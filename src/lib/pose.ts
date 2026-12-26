import type { RepPhase } from "@/lib/rep-counter";

export interface Landmark {
  x: number;
  y: number;
  z?: number;
  visibility?: number;
}

export interface JointAngles {
  elbow: number;
  shoulder: number;
  hip: number;
  knee: number;
}

export interface FormReport {
  angles: JointAngles;
  faults: string[];
  summary: string;
}

export const FORM_MOVEMENTS = [
  { id: "push-up", label: "Push-ups", exercise: "Push-Up" },
  { id: "squat", label: "Squats", exercise: "Squat" },
  { id: "pull-up", label: "Pull-ups", exercise: "Pull-Up" },
  { id: "plank", label: "Plank", exercise: "Plank" },
  { id: "dip", label: "Dips", exercise: "Dip" },
  { id: "pike-push-up", label: "Pike Push-ups", exercise: "Pike Push-Up" },
] as const;

export type FormMovementId = (typeof FORM_MOVEMENTS)[number]["id"];

const POSE = {
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
  leftKnee: 25,
  rightKnee: 26,
  leftAnkle: 27,
  rightAnkle: 28,
} as const;

export function angleAt(a: Landmark, b: Landmark, c: Landmark): number {
  const ab = { x: a.x - b.x, y: a.y - b.y };
  const cb = { x: c.x - b.x, y: c.y - b.y };
  const dot = ab.x * cb.x + ab.y * cb.y;
  const mag = Math.hypot(ab.x, ab.y) * Math.hypot(cb.x, cb.y);
  if (mag === 0) return 0;
  const cosine = Math.min(1, Math.max(-1, dot / mag));
  return Math.round((Math.acos(cosine) * 180) / Math.PI);
}

function mid(a: Landmark, b: Landmark): Landmark {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function measureAngles(landmarks: Landmark[]): JointAngles {
  const shoulder = mid(landmarks[POSE.leftShoulder], landmarks[POSE.rightShoulder]);
  const elbow = landmarks[POSE.leftElbow];
  const wrist = landmarks[POSE.leftWrist];
  const hip = mid(landmarks[POSE.leftHip], landmarks[POSE.rightHip]);
  const knee = landmarks[POSE.leftKnee];
  const ankle = landmarks[POSE.leftAnkle];

  return {
    elbow: angleAt(shoulder, elbow, wrist),
    shoulder: angleAt(elbow, shoulder, hip),
    hip: angleAt(shoulder, hip, knee),
    knee: angleAt(hip, knee, ankle),
  };
}

export function hipLineDelta(landmarks: Landmark[]): number {
  const shoulder = mid(landmarks[POSE.leftShoulder], landmarks[POSE.rightShoulder]);
  const hip = mid(landmarks[POSE.leftHip], landmarks[POSE.rightHip]);
  const ankle = mid(landmarks[POSE.leftAnkle], landmarks[POSE.rightAnkle]);
  const expectedY = (shoulder.y + ankle.y) / 2;
  return hip.y - expectedY;
}

function movementOf(poseName: string): FormMovementId | "other" {
  const name = poseName.toLowerCase();
  if (name.includes("pike")) return "pike-push-up";
  if (name.includes("plank")) return "plank";
  if (name.includes("dip")) return "dip";
  if (name.includes("pull")) return "pull-up";
  if (name.includes("squat")) return "squat";
  if (name.includes("push")) return "push-up";
  return "other";
}

function atPullPeak(repPhase: RepPhase | undefined, elbow: number): boolean {
  if (repPhase) {
    return repPhase === "BOTTOM" || repPhase === "CONCENTRIC";
  }
  return elbow < 140 && elbow > 85;
}

function atBottomPhase(repPhase: RepPhase | undefined, jointAngle: number, downAngle: number): boolean {
  if (repPhase) {
    return repPhase === "BOTTOM" || repPhase === "ECCENTRIC";
  }
  return jointAngle < downAngle + 45;
}

export function analyzeForm(
  landmarks: Landmark[],
  poseName: string,
  options?: { repPhase?: RepPhase },
): FormReport {
  const angles = measureAngles(landmarks);
  const faults: string[] = [];
  const name = poseName.toLowerCase();
  const movement = movementOf(poseName);
  const lineDelta = hipLineDelta(landmarks);
  const repPhase = options?.repPhase;

  if (
    movement === "pull-up" &&
    atPullPeak(repPhase, angles.elbow) &&
    angles.elbow > 85 &&
    angles.elbow < 130
  ) {
    faults.push("Incomplete pull: chin not over the bar yet.");
  }
  if (
    (movement === "push-up" || movement === "plank") &&
    (lineDelta > 0.035 || (angles.hip < 155 && lineDelta > -0.03))
  ) {
    faults.push("Hip sag: the hips dropped out of the straight body line.");
  }
  if ((movement === "push-up" || movement === "plank") && lineDelta < -0.035) {
    faults.push("Hip pike: the hips lifted above the shoulder-to-heel line.");
  }
  if (
    movement === "push-up" &&
    atBottomPhase(repPhase, angles.elbow, 95) &&
    angles.elbow > 115
  ) {
    faults.push("Shallow push-up: elbows never reached a full bottom bend.");
  }
  if (
    movement === "squat" &&
    atBottomPhase(repPhase, angles.knee, 100) &&
    angles.knee > 115
  ) {
    faults.push("Incomplete squat depth: hips never dropped below parallel.");
  }
  if (
    movement === "dip" &&
    atBottomPhase(repPhase, angles.elbow, 95) &&
    angles.elbow > 110
  ) {
    faults.push("Shallow dip: elbows never dropped to shoulder depth.");
  }
  if (movement === "pike-push-up" && angles.hip > 125) {
    faults.push("Lost pike: hips opened and the press turned into a push-up.");
  }
  if (movement === "pike-push-up" && angles.elbow > 115) {
    faults.push("Shallow pike press: elbows never bent enough at the bottom.");
  }
  if (name.includes("l-sit") && (angles.hip > 110 || angles.knee < 160)) {
    faults.push("L-sit compression broke: hips opened or knees bent.");
  }
  if (name.includes("handstand") && angles.hip < 165) {
    faults.push("Banana-back handstand: ribs flared and the lumbar spine arched.");
  }
  if (faults.length === 0) {
    faults.push("No major fault detected on this frame. Keep the same joint positions.");
  }

  return {
    angles,
    faults,
    summary: `${poseName}: elbow ${angles.elbow}°, shoulder ${angles.shoulder}°, hip ${angles.hip}°, knee ${angles.knee}°. ${faults.join(" ")}`,
  };
}

function point(x: number, y: number): Landmark {
  return { x, y, visibility: 1 };
}

export const DEMO_POSES: {
  id: string;
  label: string;
  exercise: string;
  movement: FormMovementId | "other";
  landmarks: Landmark[];
}[] = [
  {
    id: "pull-half",
    label: "Pull-Up Half-Rep",
    exercise: "Pull-Up",
    movement: "pull-up",
    landmarks: blankPose({
      elbow: point(0.38, 0.34),
      wrist: point(0.36, 0.22),
      hipY: 0.58,
      kneeY: 0.78,
    }),
  },
  {
    id: "pull-clean",
    label: "Clean Pull-Up",
    exercise: "Pull-Up",
    movement: "pull-up",
    landmarks: blankPose({
      elbow: point(0.34, 0.28),
      wrist: point(0.4, 0.18),
      hipY: 0.52,
      kneeY: 0.74,
      shoulderY: 0.26,
    }),
  },
  {
    id: "push-sag",
    label: "Push-Up Hip Sag",
    exercise: "Push-Up",
    movement: "push-up",
    landmarks: blankPose({
      elbow: point(0.34, 0.52),
      wrist: point(0.28, 0.62),
      hipY: 0.62,
      kneeY: 0.64,
      shoulderY: 0.48,
    }),
  },
  {
    id: "push-clean",
    label: "Clean Push-Up",
    exercise: "Push-Up",
    movement: "push-up",
    landmarks: floorPose({
      shoulder: point(0.3, 0.46),
      elbow: point(0.22, 0.58),
      wrist: point(0.3, 0.7),
      hip: point(0.52, 0.46),
      knee: point(0.68, 0.46),
      ankle: point(0.84, 0.46),
    }),
  },
  {
    id: "squat-shallow",
    label: "Shallow Squat",
    exercise: "Squat",
    movement: "squat",
    landmarks: floorPose({
      shoulder: point(0.5, 0.3),
      elbow: point(0.4, 0.42),
      wrist: point(0.38, 0.52),
      hip: point(0.5, 0.5),
      knee: point(0.42, 0.64),
      ankle: point(0.5, 0.88),
    }),
  },
  {
    id: "squat-clean",
    label: "Deep Squat",
    exercise: "Squat",
    movement: "squat",
    landmarks: floorPose({
      shoulder: point(0.5, 0.28),
      elbow: point(0.4, 0.4),
      wrist: point(0.38, 0.5),
      hip: point(0.5, 0.58),
      knee: point(0.38, 0.7),
      ankle: point(0.5, 0.86),
    }),
  },
  {
    id: "plank-sag",
    label: "Plank Hip Sag",
    exercise: "Plank",
    movement: "plank",
    landmarks: floorPose({
      shoulder: point(0.28, 0.5),
      elbow: point(0.24, 0.6),
      wrist: point(0.2, 0.68),
      hip: point(0.52, 0.64),
      knee: point(0.68, 0.58),
      ankle: point(0.84, 0.54),
    }),
  },
  {
    id: "plank-pike",
    label: "Plank Hip Pike",
    exercise: "Plank",
    movement: "plank",
    landmarks: floorPose({
      shoulder: point(0.28, 0.52),
      elbow: point(0.24, 0.62),
      wrist: point(0.2, 0.7),
      hip: point(0.52, 0.38),
      knee: point(0.68, 0.46),
      ankle: point(0.84, 0.54),
    }),
  },
  {
    id: "plank-clean",
    label: "Clean Plank",
    exercise: "Plank",
    movement: "plank",
    landmarks: floorPose({
      shoulder: point(0.28, 0.5),
      elbow: point(0.24, 0.6),
      wrist: point(0.2, 0.68),
      hip: point(0.52, 0.5),
      knee: point(0.68, 0.5),
      ankle: point(0.84, 0.5),
    }),
  },
  {
    id: "dip-shallow",
    label: "Shallow Dip",
    exercise: "Dip",
    movement: "dip",
    landmarks: blankPose({
      elbow: point(0.4, 0.4),
      wrist: point(0.42, 0.5),
      hipY: 0.58,
      kneeY: 0.76,
      shoulderY: 0.32,
    }),
  },
  {
    id: "dip-clean",
    label: "Deep Dip",
    exercise: "Dip",
    movement: "dip",
    landmarks: blankPose({
      elbow: point(0.32, 0.42),
      wrist: point(0.4, 0.5),
      hipY: 0.6,
      kneeY: 0.78,
      shoulderY: 0.34,
    }),
  },
  {
    id: "pike-flat",
    label: "Pike Push-Up Flat",
    exercise: "Pike Push-Up",
    movement: "pike-push-up",
    landmarks: floorPose({
      shoulder: point(0.3, 0.48),
      elbow: point(0.3, 0.58),
      wrist: point(0.3, 0.7),
      hip: point(0.52, 0.48),
      knee: point(0.68, 0.5),
      ankle: point(0.84, 0.52),
    }),
  },
  {
    id: "pike-clean",
    label: "Clean Pike Push-Up",
    exercise: "Pike Push-Up",
    movement: "pike-push-up",
    landmarks: floorPose({
      shoulder: point(0.32, 0.5),
      elbow: point(0.24, 0.62),
      wrist: point(0.32, 0.74),
      hip: point(0.5, 0.26),
      knee: point(0.64, 0.48),
      ankle: point(0.76, 0.7),
    }),
  },
  {
    id: "clean-lsit",
    label: "Clean L-Sit",
    exercise: "L-Sit",
    movement: "other",
    landmarks: blankPose({
      elbow: point(0.4, 0.5),
      wrist: point(0.4, 0.62),
      hipY: 0.5,
      kneeY: 0.5,
      ankle: point(0.72, 0.5),
      shoulderY: 0.38,
    }),
  },
  {
    id: "banana-hs",
    label: "Banana-Back Handstand",
    exercise: "Handstand",
    movement: "other",
    landmarks: blankPose({
      elbow: point(0.46, 0.62),
      wrist: point(0.46, 0.78),
      shoulderY: 0.48,
      hipY: 0.34,
      kneeY: 0.2,
      ankle: point(0.58, 0.1),
      hipX: 0.56,
    }),
  },
];

function floorPose(options: {
  shoulder: Landmark;
  elbow: Landmark;
  wrist: Landmark;
  hip: Landmark;
  knee: Landmark;
  ankle: Landmark;
}): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => point(0.5, 0.5));
  landmarks[POSE.leftShoulder] = options.shoulder;
  landmarks[POSE.rightShoulder] = point(options.shoulder.x, options.shoulder.y + 0.04);
  landmarks[POSE.leftElbow] = options.elbow;
  landmarks[POSE.rightElbow] = point(options.elbow.x, options.elbow.y + 0.04);
  landmarks[POSE.leftWrist] = options.wrist;
  landmarks[POSE.rightWrist] = point(options.wrist.x, options.wrist.y + 0.04);
  landmarks[POSE.leftHip] = options.hip;
  landmarks[POSE.rightHip] = point(options.hip.x, options.hip.y + 0.04);
  landmarks[POSE.leftKnee] = options.knee;
  landmarks[POSE.rightKnee] = point(options.knee.x, options.knee.y + 0.04);
  landmarks[POSE.leftAnkle] = options.ankle;
  landmarks[POSE.rightAnkle] = point(options.ankle.x, options.ankle.y + 0.04);
  return landmarks;
}

function blankPose(options: {
  elbow: Landmark;
  wrist: Landmark;
  hipY: number;
  kneeY: number;
  shoulderY?: number;
  ankle?: Landmark;
  hipX?: number;
}): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => point(0.5, 0.5));
  const shoulderY = options.shoulderY ?? 0.32;
  const hipX = options.hipX ?? 0.5;
  landmarks[POSE.leftShoulder] = point(0.42, shoulderY);
  landmarks[POSE.rightShoulder] = point(0.58, shoulderY);
  landmarks[POSE.leftElbow] = options.elbow;
  landmarks[POSE.rightElbow] = point(1 - options.elbow.x, options.elbow.y);
  landmarks[POSE.leftWrist] = options.wrist;
  landmarks[POSE.rightWrist] = point(1 - options.wrist.x, options.wrist.y);
  landmarks[POSE.leftHip] = point(hipX - 0.06, options.hipY);
  landmarks[POSE.rightHip] = point(hipX + 0.06, options.hipY);
  landmarks[POSE.leftKnee] = point(0.46, options.kneeY);
  landmarks[POSE.rightKnee] = point(0.54, options.kneeY);
  landmarks[POSE.leftAnkle] = options.ankle ?? point(0.46, Math.min(0.92, options.kneeY + 0.16));
  landmarks[POSE.rightAnkle] = options.ankle
    ? point(options.ankle.x + 0.04, options.ankle.y)
    : point(0.54, Math.min(0.92, options.kneeY + 0.16));
  return landmarks;
}

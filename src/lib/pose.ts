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

export function analyzeForm(landmarks: Landmark[], poseName: string): FormReport {
  const angles = measureAngles(landmarks);
  const faults: string[] = [];
  const name = poseName.toLowerCase();

  if (name.includes("pull") && angles.elbow > 70) {
    faults.push("Incomplete lockout / half-rep: elbows never closed enough at the top.");
  }
  if ((name.includes("push") || name.includes("dip")) && angles.hip < 155) {
    faults.push("Hip sag: the hips dropped out of the straight body line.");
  }
  if (name.includes("l-sit") && (angles.hip > 110 || angles.knee < 160)) {
    faults.push("L-sit compression broke: hips opened or knees bent.");
  }
  if (name.includes("handstand") && angles.hip < 165) {
    faults.push("Banana-back handstand: ribs flared and the lumbar spine arched.");
  }
  if (angles.knee < 150 && name.includes("pistol") === false && name.includes("squat")) {
    faults.push("Knee cave or incomplete squat depth control.");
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
  landmarks: Landmark[];
}[] = [
  {
    id: "pull-half",
    label: "Pull-Up Half-Rep",
    exercise: "Pull-Up",
    landmarks: blankPose({
      elbow: point(0.38, 0.34),
      wrist: point(0.36, 0.22),
      hipY: 0.58,
      kneeY: 0.78,
    }),
  },
  {
    id: "push-sag",
    label: "Push-Up Hip Sag",
    exercise: "Push-Up",
    landmarks: blankPose({
      elbow: point(0.34, 0.52),
      wrist: point(0.28, 0.62),
      hipY: 0.62,
      kneeY: 0.64,
      shoulderY: 0.48,
    }),
  },
  {
    id: "clean-lsit",
    label: "Clean L-Sit",
    exercise: "L-Sit",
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

import { getTutorialForTutorialMove, type SkillTutorial } from "@/data/skill-tutorials";
import type { FormMovementId } from "@/lib/pose";

export type TutorialMove =
  | "pull-up"
  | "push-up"
  | "dip"
  | "squat"
  | "plank"
  | "pike-push-up"
  | "l-sit"
  | "handstand"
  | "pistol";

/** OpenGym3D moves with dedicated baked AnimationClips in their GLB. */
export const BAKED_GLB_BY_MOVE: Partial<Record<TutorialMove, string>> = {
  "push-up": "/models/opengym3d/push_up.glb",
  squat: "/models/opengym3d/squat.glb",
  plank: "/models/opengym3d/plank.glb",
  pistol: "/models/opengym3d/pistol_squat.glb",
};

/** @deprecated use BAKED_GLB_BY_MOVE */
export const GLB_MODEL_BY_MOVE = BAKED_GLB_BY_MOVE;

export const PROCEDURAL_OPENGYM_MOVES: TutorialMove[] = [
  "pull-up",
  "dip",
  "pike-push-up",
  "handstand",
  "l-sit",
];

export const OPENGYM_RIG_URL = "/models/opengym3d/squat.glb";

export function usesBakedOpenGymClip(move: TutorialMove): boolean {
  return BAKED_GLB_BY_MOVE[move] !== undefined;
}

export function has3DModelForMove(move: TutorialMove): boolean {
  return (ALL_TUTORIAL_MOVES as TutorialMove[]).includes(move);
}

export function glbModelUrlForMove(move: TutorialMove): string {
  return BAKED_GLB_BY_MOVE[move] ?? OPENGYM_RIG_URL;
}

export const ALL_TUTORIAL_MOVES: TutorialMove[] = [
  "push-up",
  "squat",
  "pull-up",
  "plank",
  "dip",
  "pike-push-up",
  "l-sit",
  "handstand",
  "pistol",
];

export const CORE_TUTORIAL_MOVES: { id: TutorialMove; label: string }[] = [
  { id: "push-up", label: "Push-ups" },
  { id: "squat", label: "Squats" },
  { id: "pull-up", label: "Pull-ups" },
  { id: "plank", label: "Plank" },
  { id: "dip", label: "Dips" },
  { id: "pike-push-up", label: "Pike Push-ups" },
];

export const TARGET_MUSCLES: Partial<
  Record<TutorialMove, { primary: string[]; secondary: string[] }>
> = {
  "push-up": { primary: ["Chest", "Triceps"], secondary: ["Front delts", "Core"] },
  squat: { primary: ["Quads", "Glutes"], secondary: ["Hamstrings", "Core"] },
  "pull-up": { primary: ["Lats", "Biceps"], secondary: ["Rear delts", "Core"] },
  plank: { primary: ["Core", "Shoulders"], secondary: ["Glutes", "Quads"] },
  dip: { primary: ["Triceps", "Chest"], secondary: ["Front delts", "Core"] },
  "pike-push-up": { primary: ["Delts", "Triceps"], secondary: ["Upper chest", "Core"] },
  "l-sit": { primary: ["Hip flexors", "Core"], secondary: ["Triceps", "Quads"] },
  handstand: { primary: ["Delts", "Traps"], secondary: ["Core", "Wrists"] },
  pistol: { primary: ["Quads", "Glutes"], secondary: ["Ankles", "Core"] },
};

export interface FormCheckpointPhase {
  title: string;
  bullets: string[];
}

export interface FormGuideContent {
  alignmentCues: string[];
  jointAngles: string[];
  phases: FormCheckpointPhase[];
  mistakes: string[];
  regression: string;
  progression: string;
  voiceCueScript: string;
}

export const FORM_GUIDE_BY_MOVE: Record<TutorialMove, FormGuideContent> = {
  "push-up": {
    alignmentCues: ["Wrists under shoulders", "Ribs down, glutes tight", "Neck long — eyes slightly ahead"],
    jointAngles: ["Elbows ~30–45° from torso", "Chest within a fist of the floor", "Straight line ear → hip → heel"],
    phases: [
      { title: "Setup", bullets: ["Hands shoulder-width, fingers spread", "Brace core before the first rep"] },
      { title: "Lowering", bullets: ["Lead with the chest, not the hips", "Elbows track back, not flared wide"] },
      { title: "Lockout", bullets: ["Push the floor away", "Finish with shoulders over wrists, hips still level"] },
    ],
    mistakes: ["Hips sag or pike", "Partial range — chest never travels", "Head cranes forward"],
    regression: "Incline push-up on a bench or wall until you own a full hollow line.",
    progression: "Diamond or tempo push-ups (3s lower) before adding load or plyos.",
    voiceCueScript:
      "Hollow body, chest to fist height, elbows back forty-five degrees, full lockout every rep.",
  },
  "pull-up": {
    alignmentCues: ["Dead hang with active shoulders", "Hollow rib position", "Chin clears without neck jut"],
    jointAngles: ["Elbows drive toward back pockets", "Shoulders depressed before pull", "Full hang between reps"],
    phases: [
      { title: "Setup", bullets: ["Grip just outside shoulders", "Pack scapula — no shrug at the bottom"] },
      { title: "Pull", bullets: ["Chest leads toward the bar", "Drive elbows down, not out"] },
      { title: "Lowering", bullets: ["Control the eccentric", "Reset to a dead hang each rep"] },
    ],
    mistakes: ["Kipping or swinging", "Half reps — chin never clears", "Shrugging into the rep"],
    regression: "Scapular pulls and slow negatives before full pull-ups.",
    progression: "Chest-to-bar or weighted pull-ups when 3×8 strict reps feel clean.",
    voiceCueScript:
      "Dead hang, pack the shoulders, pull the chest to the bar, control every inch down.",
  },
  squat: {
    alignmentCues: ["Feet hip-width, toes slight out", "Knees track over mid-foot", "Chest tall, brace before descent"],
    jointAngles: ["Hips sit between heels at depth", "Shins forward, heels planted", "Stand by driving the floor away"],
    phases: [
      { title: "Setup", bullets: ["Ribs stacked over pelvis", "Spread the floor with your feet"] },
      { title: "Lowering / Hold", bullets: ["Hips back then down", "Pause only if you can stay braced"] },
      { title: "Drive", bullets: ["Push mid-foot and heel", "Glutes finish the rep — hips forward"] },
    ],
    mistakes: ["Heels lift", "Knees collapse inward", "Rounding at the bottom"],
    regression: "Box squat or supported split squat to build depth with control.",
    progression: "Bulgarian split squat or tempo squats before pistols or jump work.",
    voiceCueScript: "Brace, sit between the heels, knees track the toes, drive the floor away to stand.",
  },
  plank: {
    alignmentCues: ["Elbows under shoulders", "Posterior pelvic tilt", "Quads and glutes on"],
    jointAngles: ["Straight line shoulder → ankle", "Neck neutral", "Ribs not flaring"],
    phases: [
      { title: "Setup", bullets: ["Screw elbows into the floor", "Squeeze glutes hard"] },
      { title: "Hold", bullets: ["Breathe behind the brace", "Push the floor away"] },
      { title: "Reset", bullets: ["Shake out wrists between sets", "Stop when hips drop"] },
    ],
    mistakes: ["Hips sag or pike", "Holding breath and losing brace", "Shoulders creeping to ears"],
    regression: "Incline plank on a bench or dead bug holds.",
    progression: "Longer holds or RKC plank contractions before advanced lever work.",
    voiceCueScript: "Ribs down, glutes tight, push the floor away, breathe behind your brace.",
  },
  dip: {
    alignmentCues: ["Shoulders depressed at the top", "Legs slightly forward for balance", "Full lockout each rep"],
    jointAngles: ["Elbows track back ~45°", "Torso slight forward for chest bias", "Depth where shoulders stay packed"],
    phases: [
      { title: "Setup", bullets: ["Lock out and depress scapula", "Grip the bars, ribs down"] },
      { title: "Lowering", bullets: ["Elbows back, chest proud", "Stop before shoulder pinch"] },
      { title: "Press", bullets: ["Press straight up", "Finish shoulders away from ears"] },
    ],
    mistakes: ["Shrugging at the bottom", "Bouncing out of depth", "Flaring elbows to 90°"],
    regression: "Bench dips or band-assisted dips with a reduced range.",
    progression: "Ring dips or weighted dips after 3×8 clean bar dips.",
    voiceCueScript: "Shoulders down, elbows back, chest proud, press to a full lockout.",
  },
  "pike-push-up": {
    alignmentCues: ["Hips high, inverted V shape", "Head travels between hands", "Weight biased toward shoulders"],
    jointAngles: ["Elbows bend back toward hips", "Hips stack over shoulders at depth", "Press to full arm extension"],
    phases: [
      { title: "Setup", bullets: ["Walk feet closer for more load on delts", "Look at the floor between hands"] },
      { title: "Lowering", bullets: ["Head travels forward and down", "Keep hips from collapsing"] },
      { title: "Press", bullets: ["Push the floor away", "Return to tall pike"] },
    ],
    mistakes: ["Turning it into a regular push-up", "Elbows flaring wide", "Collapsing the hips"],
    regression: "Feet farther back or hands on a box to reduce shoulder demand.",
    progression: "Feet on a box pike push-ups, then wall handstand push-up negatives.",
    voiceCueScript: "Pike tall, head between the hands, elbows back, press to full lockout.",
  },
  "l-sit": {
    alignmentCues: ["Depress shoulders away from ears", "Ribs down, legs straight", "Toes at hip height or higher"],
    jointAngles: ["Shoulders ~90° flexion", "Hips flexed 90°", "Knees locked"],
    phases: [
      { title: "Setup", bullets: ["Press the floor or parallettes down", "Lock the knees and point toes"] },
      { title: "Hold", bullets: ["Lean shoulders slightly forward of wrists", "Breathe in short cycles"] },
      { title: "Exit", bullets: ["Lower with control", "Shake out wrists and hips"] },
    ],
    mistakes: ["Shoulders shrug to ears", "Knees bend to cheat height", "Rounding the upper back"],
    regression: "Tuck L-sit or one-leg tucked holds on the floor.",
    progression: "V-sit or longer holds before moving to manna progressions.",
    voiceCueScript: "Shoulders down, ribs in, legs locked, hold the L with proud posture.",
  },
  handstand: {
    alignmentCues: ["Ribs in, glutes tight", "Stack wrist → shoulder → hip", "Look between hands"],
    jointAngles: ["Elbows locked", "Hips over shoulders", "Ankles stacked over hips"],
    phases: [
      { title: "Setup", bullets: ["Kick up with control near a wall if needed", "Spread fingers, push the floor"] },
      { title: "Hold", bullets: ["Micro-adjust with fingers and shoulders", "Keep a straight line"] },
      { title: "Bail", bullets: ["Pike out safely to the side", "Never fight a banana collapse"] },
    ],
    mistakes: ["Arching the lower back", "Bent arms", "Looking too far forward and breaking line"],
    regression: "Wall walks and chest-to-wall holds for time.",
    progression: "Freestanding balance drills, then tuck/straddle work away from the wall.",
    voiceCueScript: "Stack tight, push tall through the shoulders, ribs in, breathe steady upside down.",
  },
  pistol: {
    alignmentCues: ["Standing foot flat, knee tracks toe", "Counterbalance arms forward", "Opposite leg reaches forward"],
    jointAngles: ["Working hip below knee at depth", "Heel planted", "Torso as upright as mobility allows"],
    phases: [
      { title: "Setup", bullets: ["Find a focal point", "Brace before sitting"] },
      { title: "Lowering / Hold", bullets: ["Sit between hip and heel", "Keep the heel down"] },
      { title: "Drive", bullets: ["Push the floor away", "Stand without the free leg touching"] },
    ],
    mistakes: ["Heel lifting", "Knee collapsing inward", "Dropping into depth without control"],
    regression: "Assisted pistol holding a rack or band, or box pistols.",
    progression: "Pause pistols or weighted single-leg squat variations.",
    voiceCueScript: "Heel planted, sit with control, chest tall, stand strong on one leg.",
  },
};

export function getVideoTutorialForMove(move: TutorialMove): SkillTutorial | null {
  return getTutorialForTutorialMove(move);
}

export function youtubeEmbedSrc(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1`;
}

export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`;
}

export type CameraPresetId = "side" | "front" | "threeQuarter";

/** OrbitControls distance limits for the 3D Angle Preview. */
export const ORBIT_CONTROL_LIMITS = { minDistance: 1.8, maxDistance: 6.5 } as const;

const UPRIGHT_TARGET: [number, number, number] = [0, 0.85, 0];
const FLOOR_TARGET: [number, number, number] = [0, 0.35, 0];

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { position: [number, number, number]; target: [number, number, number]; fov: number }
> = {
  side: { position: [3.35, 1.05, 0.35], target: UPRIGHT_TARGET, fov: 42 },
  front: { position: [0.08, 1.0, 3.65], target: UPRIGHT_TARGET, fov: 42 },
  threeQuarter: { position: [2.55, 1.2, 2.55], target: UPRIGHT_TARGET, fov: 42 },
};

function glbPreviewCameraDistanceScale(move: TutorialMove): number {
  switch (move) {
    case "push-up":
    case "plank":
    case "pike-push-up":
      return 1.24;
    case "squat":
    case "pistol":
      return 1.2;
    case "pull-up":
    case "handstand":
      return 1.18;
    case "dip":
    case "l-sit":
      return 1.14;
    default:
      return 1.12;
  }
}

export function cameraLookTarget(move: TutorialMove): [number, number, number] {
  if (move === "push-up" || move === "plank" || move === "pike-push-up" || move === "handstand") {
    return FLOOR_TARGET;
  }
  if (move === "pistol" || move === "l-sit") {
    return [0, 0.55, 0];
  }
  if (move === "pull-up") {
    return [0, 1.05, 0];
  }
  return UPRIGHT_TARGET;
}

export function cameraPresetForMove(
  preset: CameraPresetId,
  move: TutorialMove,
): { position: [number, number, number]; target: [number, number, number]; fov: number } {
  const base = CAMERA_PRESETS[preset];
  const target = cameraLookTarget(move);
  const dy = target[1] - UPRIGHT_TARGET[1];
  const distScale = glbPreviewCameraDistanceScale(move);
  return {
    fov: base.fov,
    target,
    position: [base.position[0] * distScale, base.position[1] + dy, base.position[2] * distScale],
  };
}

export type TutorialProp = "none" | "pullup-bar" | "parallel-bars" | "floor-mat";

export interface TutorialPose {
  rootY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  /** Counter-translation when prone so the figure stays centered over the floor mat. */
  bodyOffsetZ: number;
  upperArmL: number;
  forearmL: number;
  upperArmR: number;
  forearmR: number;
  thighL: number;
  shinL: number;
  thighR: number;
  shinR: number;
  prop: TutorialProp;
}

function animWave(phase: number): number {
  return (1 - Math.cos(phase * Math.PI * 2)) / 2;
}

function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Counter Z drift when rotating the torso (rotateX(-90°) sends local +Y to world −Z). */
export function horizontalBodyOffsetZ(bodyRotX: number): number {
  const tilt = Math.abs(bodyRotX);
  if (tilt < 0.55) return 0;
  return -0.95 * Math.sin(bodyRotX);
}

export function poseFor(move: TutorialMove, phase: number): TutorialPose {
  const w = animWave(phase);
  const idle = (partial: Partial<TutorialPose> & Pick<TutorialPose, "prop">): TutorialPose => ({
    rootY: 0.85,
    bodyRotX: 0,
    bodyRotY: 0,
    bodyRotZ: 0,
    upperArmL: -0.15,
    forearmL: -0.35,
    upperArmR: 0.15,
    forearmR: 0.35,
    thighL: 0.05,
    shinL: 0.08,
    thighR: -0.05,
    shinR: -0.08,
    ...partial,
    bodyOffsetZ: partial.bodyOffsetZ ?? horizontalBodyOffsetZ(partial.bodyRotX ?? 0),
  });

  switch (move) {
    case "pull-up": {
      const elbowFlex = rad(18 + w * 92);
      return idle({
        rootY: 1.28 + w * 0.24,
        upperArmL: -rad(162),
        forearmL: -rad(162) + elbowFlex,
        upperArmR: rad(162),
        forearmR: rad(162) - elbowFlex,
        thighL: rad(6 + w * 8),
        shinL: rad(10),
        thighR: -rad(6 + w * 8),
        shinR: -rad(10),
        prop: "pullup-bar",
      });
    }
    case "push-up": {
      const elbowFlex = rad(12 + w * 73);
      return idle({
        rootY: 0.4 - w * 0.06,
        bodyRotX: -rad(90),
        upperArmL: -rad(82),
        forearmL: -rad(82) + elbowFlex,
        upperArmR: rad(82),
        forearmR: rad(82) - elbowFlex,
        thighL: rad(178),
        shinL: rad(175),
        thighR: rad(178),
        shinR: rad(175),
        prop: "floor-mat",
      });
    }
    case "dip": {
      const elbowFlex = rad(16 + w * 88);
      return idle({
        rootY: 0.98 - w * 0.22,
        upperArmL: -rad(32),
        forearmL: -rad(32) + elbowFlex,
        upperArmR: rad(32),
        forearmR: rad(32) - elbowFlex,
        thighL: rad(8),
        shinL: rad(10),
        thighR: -rad(8),
        shinR: -rad(10),
        prop: "parallel-bars",
      });
    }
    case "squat": {
      const kneeFlex = rad(20 + w * 95);
      return idle({
        rootY: 0.86 - w * 0.28,
        upperArmL: -rad(58),
        forearmL: -rad(38),
        upperArmR: rad(58),
        forearmR: rad(38),
        thighL: rad(22 + w * 72),
        shinL: -rad(108) + kneeFlex,
        thighR: -rad(22 + w * 72),
        shinR: rad(108) - kneeFlex,
        prop: "none",
      });
    }
    case "plank": {
      return idle({
        rootY: 0.36,
        bodyRotX: -rad(90),
        upperArmL: -rad(88),
        forearmL: -rad(12),
        upperArmR: rad(88),
        forearmR: rad(12),
        thighL: rad(175),
        shinL: rad(172),
        thighR: rad(175),
        shinR: rad(172),
        prop: "floor-mat",
      });
    }
    case "pike-push-up": {
      const elbow = rad(18 + w * 62);
      return idle({
        rootY: 0.52,
        bodyRotX: -rad(58),
        upperArmL: -rad(125),
        forearmL: -rad(125) + elbow,
        upperArmR: rad(125),
        forearmR: rad(125) - elbow,
        thighL: rad(145),
        shinL: rad(160),
        thighR: rad(145),
        shinR: rad(160),
        prop: "floor-mat",
      });
    }
    case "l-sit": {
      return idle({
        rootY: 0.58,
        upperArmL: -rad(12),
        forearmL: rad(8),
        upperArmR: rad(12),
        forearmR: -rad(8),
        thighL: rad(88),
        shinL: rad(2),
        thighR: -rad(88),
        shinR: -rad(2),
        prop: "parallel-bars",
      });
    }
    case "handstand": {
      return idle({
        rootY: 0.88,
        bodyRotX: rad(180),
        upperArmL: -rad(168),
        forearmL: -rad(8),
        upperArmR: rad(168),
        forearmR: rad(8),
        thighL: rad(175),
        shinL: rad(178),
        thighR: rad(175),
        shinR: rad(178),
        prop: "floor-mat",
      });
    }
    case "pistol": {
      const knee = rad(12 + w * 105);
      return idle({
        rootY: 0.84 - w * 0.28,
        upperArmL: -rad(48),
        forearmL: -rad(28),
        upperArmR: rad(48),
        forearmR: rad(28),
        thighL: rad(22 + w * 72),
        shinL: -rad(105) + knee,
        thighR: rad(6),
        shinR: rad(8),
        prop: "none",
      });
    }
  }
}

function jointAngleDeg(upper: number, forearm: number): number {
  return Math.round(Math.abs((upper - forearm) * 180) / Math.PI);
}

function hipAngleDeg(thigh: number, shin: number): number {
  return Math.round(Math.abs(180 - ((thigh - shin) * 180) / Math.PI));
}

export function jointAngleHudLines(move: TutorialMove, pose: TutorialPose): string[] {
  const lines: string[] = [];
  const elbow = jointAngleDeg(pose.upperArmL, pose.forearmL);
  const hip = hipAngleDeg(pose.thighL, pose.shinL);

  if (move === "pull-up" || move === "dip" || move === "push-up" || move === "pike-push-up") {
    lines.push(`Elbow ${elbow}° · Target ≤90°`);
  }
  if (
    move === "squat" ||
    move === "pistol" ||
    move === "plank" ||
    move === "l-sit" ||
    move === "handstand"
  ) {
    const target =
      move === "plank" || move === "handstand" ? "Straight line" : move === "l-sit" ? "≈90° seat" : "Depth control";
    lines.push(`Hip ${hip}° · ${target}`);
  }
  if (move === "handstand" || move === "pike-push-up") {
    lines.push(`Shoulder stack · Head between arms`);
  }
  if (lines.length === 0) {
    lines.push(`Elbow ${elbow}° · Hip ${hip}°`);
  }
  return lines;
}

export function movementPhaseLabel(move: TutorialMove, phase: number): string {
  if (move === "plank" || move === "l-sit" || move === "handstand") return "Isometric · Hold";
  if (phase < 0.22) return "Eccentric · Lowering";
  if (phase < 0.38) return "Bottom · Pause";
  if (phase < 0.78) return "Concentric · Drive";
  return "Lockout";
}

export function formMovementIdFromTutorial(move: TutorialMove): FormMovementId | null {
  if (move === "l-sit" || move === "handstand" || move === "pistol") return null;
  return move;
}

export function moveForNode(nodeId: string, track: string): TutorialMove {
  if (nodeId.includes("vsit") || nodeId === "vsit") return "l-sit";
  if (nodeId.includes("front-lever") || nodeId.includes("front_lever")) return "plank";
  if (nodeId.includes("pike") || nodeId.includes("hspu")) return "pike-push-up";
  if (nodeId.includes("hollow")) return "plank";
  if (nodeId.includes("floor-row") || nodeId.includes("australian") || nodeId.includes("prone-ytw")) {
    return "pull-up";
  }
  if (nodeId.includes("plank")) return "plank";
  if (nodeId.includes("l-sit") || nodeId.includes("lsit")) return "l-sit";
  if (nodeId.includes("handstand") || nodeId.includes("hs")) return "handstand";
  if (nodeId.includes("pistol")) return "pistol";
  if (nodeId.includes("squat") || track === "legs") return "squat";
  if (nodeId.includes("dip")) return "dip";
  if (track === "push") return "push-up";
  return "pull-up";
}

export function isProxiedTutorialRig(nodeId: string, renderedMove: TutorialMove): boolean {
  const id = nodeId.toLowerCase();
  if ((id.includes("front-lever") || id.includes("front_lever")) && renderedMove === "plank") {
    return true;
  }
  if ((id.includes("vsit") || id === "vsit") && renderedMove === "l-sit") {
    return true;
  }
  return false;
}

export function highlightForMove(move: TutorialMove): string {
  if (move === "l-sit" || move === "pistol" || move === "squat" || move === "plank") {
    return "hip";
  }
  if (move === "handstand" || move === "pike-push-up") return "shoulder";
  return "elbow";
}
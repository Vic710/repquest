import type { FormMovementId } from "@/lib/pose";
import { measureAngles, type Landmark } from "@/lib/pose";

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

function point(x: number, y: number): Landmark {
  return { x, y, z: 0, visibility: 1 };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function armChain(
  shoulderX: number,
  shoulderY: number,
  upperDirRad: number,
  upperLen: number,
  foreLen: number,
  elbowInteriorDeg: number,
): { elbow: Landmark; wrist: Landmark } {
  const elbowX = shoulderX + upperLen * Math.cos(upperDirRad);
  const elbowY = shoulderY + upperLen * Math.sin(upperDirRad);
  const foreDir = upperDirRad + Math.PI - (elbowInteriorDeg * Math.PI) / 180;
  const wristX = elbowX + foreLen * Math.cos(foreDir);
  const wristY = elbowY + foreLen * Math.sin(foreDir);
  return { elbow: point(elbowX, elbowY), wrist: point(wristX, wristY) };
}

function legChain(
  hipX: number,
  hipY: number,
  thighDirRad: number,
  thighLen: number,
  shinLen: number,
  kneeInteriorDeg: number,
): { knee: Landmark; ankle: Landmark } {
  const kneeX = hipX + thighLen * Math.cos(thighDirRad);
  const kneeY = hipY + thighLen * Math.sin(thighDirRad);
  const shinDir = thighDirRad + Math.PI - (kneeInteriorDeg * Math.PI) / 180;
  const ankleX = kneeX + shinLen * Math.cos(shinDir);
  const ankleY = kneeY + shinLen * Math.sin(shinDir);
  return { knee: point(kneeX, kneeY), ankle: point(ankleX, ankleY) };
}

/** Normalized rep cycle 0 = lockout/top, 0.5 = bottom, 1 = lockout again. */
export function demoRepWave(elapsedMs: number, periodMs = 2800): number {
  const cycle = (elapsedMs % periodMs) / periodMs;
  return (1 - Math.cos(cycle * Math.PI * 2)) / 2;
}

export const DEMO_REP_PERIOD_MS = 2800;

export function generateDemoLandmarks(
  movement: FormMovementId,
  elapsedMs: number,
  simulateFault: boolean,
): Landmark[] {
  const wave = demoRepWave(elapsedMs, DEMO_REP_PERIOD_MS);
  return landmarksForDemo(movement, wave, simulateFault);
}

export function landmarksForDemo(
  movement: FormMovementId,
  wave: number,
  fault: boolean,
): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => point(0.5, 0.5));
  const depth = wave;

  switch (movement) {
    case "push-up": {
      const elbowTop = fault ? 132 : 168;
      const elbowBottom = fault ? 122 : 72;
      const elbowDeg = lerp(elbowTop, elbowBottom, depth);
      const hipY = fault ? lerp(0.5, 0.64, depth) : lerp(0.48, 0.5, depth * 0.2);
      const leftShoulder = point(0.28, 0.44);
      const leftArm = armChain(0.28, 0.44, Math.PI / 2 + 0.35, 0.12, 0.11, elbowDeg);
      const rightArm = armChain(0.34, 0.48, Math.PI / 2 + 0.35, 0.12, 0.11, elbowDeg);
      landmarks[POSE.leftShoulder] = leftShoulder;
      landmarks[POSE.rightShoulder] = point(0.34, 0.48);
      landmarks[POSE.leftElbow] = leftArm.elbow;
      landmarks[POSE.rightElbow] = rightArm.elbow;
      landmarks[POSE.leftWrist] = leftArm.wrist;
      landmarks[POSE.rightWrist] = rightArm.wrist;
      landmarks[POSE.leftHip] = point(0.56, hipY);
      landmarks[POSE.rightHip] = point(0.62, hipY + 0.03);
      landmarks[POSE.leftKnee] = point(0.72, hipY - 0.02);
      landmarks[POSE.rightKnee] = point(0.78, hipY + 0.01);
      landmarks[POSE.leftAnkle] = point(0.9, hipY - 0.02);
      landmarks[POSE.rightAnkle] = point(0.94, hipY + 0.01);
      break;
    }
    case "pike-push-up": {
      const elbowTop = fault ? 128 : 166;
      const elbowBottom = fault ? 118 : 70;
      const elbowDeg = lerp(elbowTop, elbowBottom, depth);
      const hipY = fault ? lerp(0.34, 0.52, depth) : lerp(0.22, 0.28, depth * 0.4);
      const leftArm = armChain(0.3, 0.42, Math.PI / 2 + 0.55, 0.11, 0.1, elbowDeg);
      const rightArm = armChain(0.36, 0.46, Math.PI / 2 + 0.55, 0.11, 0.1, elbowDeg);
      landmarks[POSE.leftShoulder] = point(0.3, 0.42);
      landmarks[POSE.rightShoulder] = point(0.36, 0.46);
      landmarks[POSE.leftElbow] = leftArm.elbow;
      landmarks[POSE.rightElbow] = rightArm.elbow;
      landmarks[POSE.leftWrist] = leftArm.wrist;
      landmarks[POSE.rightWrist] = rightArm.wrist;
      landmarks[POSE.leftHip] = point(0.52, hipY);
      landmarks[POSE.rightHip] = point(0.58, hipY + 0.03);
      landmarks[POSE.leftKnee] = point(0.68, 0.48);
      landmarks[POSE.rightKnee] = point(0.74, 0.51);
      landmarks[POSE.leftAnkle] = point(0.86, 0.64);
      landmarks[POSE.rightAnkle] = point(0.92, 0.67);
      break;
    }
    case "squat": {
      const kneeTop = fault ? 138 : 172;
      const kneeBottom = fault ? 96 : 68;
      const kneeDeg = lerp(kneeTop, kneeBottom, depth);
      const hipY = lerp(0.52, fault ? 0.5 : 0.42, depth);
      const leftLeg = legChain(0.44, hipY, Math.PI / 2 - 0.08, 0.14, 0.14, kneeDeg);
      const rightLeg = legChain(0.56, hipY + 0.02, Math.PI / 2 - 0.08, 0.14, 0.14, kneeDeg);
      landmarks[POSE.leftShoulder] = point(0.42, 0.24);
      landmarks[POSE.rightShoulder] = point(0.58, 0.24);
      landmarks[POSE.leftElbow] = point(0.38, 0.38);
      landmarks[POSE.rightElbow] = point(0.62, 0.38);
      landmarks[POSE.leftWrist] = point(0.36, 0.5);
      landmarks[POSE.rightWrist] = point(0.64, 0.5);
      landmarks[POSE.leftHip] = point(0.44, hipY);
      landmarks[POSE.rightHip] = point(0.56, hipY + 0.02);
      landmarks[POSE.leftKnee] = leftLeg.knee;
      landmarks[POSE.rightKnee] = rightLeg.knee;
      landmarks[POSE.leftAnkle] = leftLeg.ankle;
      landmarks[POSE.rightAnkle] = rightLeg.ankle;
      break;
    }
    case "pull-up": {
      const elbowTop = fault ? 112 : 172;
      const elbowBottom = fault ? 95 : 48;
      const elbowDeg = lerp(elbowTop, elbowBottom, depth);
      const leftArm = armChain(0.42, 0.24, Math.PI / 2 + 0.05, 0.13, 0.12, elbowDeg);
      const rightArm = armChain(0.58, 0.24, Math.PI / 2 + 0.05, 0.13, 0.12, elbowDeg);
      landmarks[POSE.leftShoulder] = point(0.42, 0.24);
      landmarks[POSE.rightShoulder] = point(0.58, 0.24);
      landmarks[POSE.leftElbow] = leftArm.elbow;
      landmarks[POSE.rightElbow] = rightArm.elbow;
      landmarks[POSE.leftWrist] = leftArm.wrist;
      landmarks[POSE.rightWrist] = rightArm.wrist;
      landmarks[POSE.leftHip] = point(0.46, 0.54);
      landmarks[POSE.rightHip] = point(0.54, 0.54);
      landmarks[POSE.leftKnee] = point(0.46, 0.76);
      landmarks[POSE.rightKnee] = point(0.54, 0.76);
      landmarks[POSE.leftAnkle] = point(0.46, 0.92);
      landmarks[POSE.rightAnkle] = point(0.54, 0.92);
      break;
    }
    case "dip": {
      const elbowTop = fault ? 128 : 166;
      const elbowBottom = fault ? 118 : 54;
      const elbowDeg = lerp(elbowTop, elbowBottom, depth);
      const leftArm = armChain(0.4, 0.3, Math.PI / 2 + 0.25, 0.11, 0.1, elbowDeg);
      const rightArm = armChain(0.6, 0.3, Math.PI / 2 + 0.25, 0.11, 0.1, elbowDeg);
      landmarks[POSE.leftShoulder] = point(0.4, 0.3);
      landmarks[POSE.rightShoulder] = point(0.6, 0.3);
      landmarks[POSE.leftElbow] = leftArm.elbow;
      landmarks[POSE.rightElbow] = rightArm.elbow;
      landmarks[POSE.leftWrist] = leftArm.wrist;
      landmarks[POSE.rightWrist] = rightArm.wrist;
      landmarks[POSE.leftHip] = point(0.46, 0.58);
      landmarks[POSE.rightHip] = point(0.54, 0.58);
      landmarks[POSE.leftKnee] = point(0.46, 0.78);
      landmarks[POSE.rightKnee] = point(0.54, 0.78);
      landmarks[POSE.leftAnkle] = point(0.46, 0.92);
      landmarks[POSE.rightAnkle] = point(0.54, 0.92);
      break;
    }
    case "plank": {
      const sag = fault ? 0.14 : 0.004;
      const shoulderY = 0.5;
      const ankleY = 0.5;
      const hipY = shoulderY + sag + (fault ? 0 : Math.sin(depth * Math.PI * 2) * 0.004);
      landmarks[POSE.leftShoulder] = point(0.28, shoulderY);
      landmarks[POSE.rightShoulder] = point(0.32, shoulderY + 0.04);
      landmarks[POSE.leftElbow] = point(0.24, 0.6);
      landmarks[POSE.rightElbow] = point(0.28, 0.64);
      landmarks[POSE.leftWrist] = point(0.2, 0.68);
      landmarks[POSE.rightWrist] = point(0.24, 0.72);
      landmarks[POSE.leftHip] = point(0.52, hipY);
      landmarks[POSE.rightHip] = point(0.56, hipY + 0.04);
      landmarks[POSE.leftKnee] = point(0.68, fault ? 0.58 : 0.5);
      landmarks[POSE.rightKnee] = point(0.72, fault ? 0.6 : 0.5);
      landmarks[POSE.leftAnkle] = point(0.84, ankleY);
      landmarks[POSE.rightAnkle] = point(0.88, ankleY + 0.04);
      break;
    }
  }

  return landmarks;
}

export function primaryAngleForExercise(
  movement: FormMovementId,
  landmarks: Landmark[],
  exerciseName: string,
): number {
  const angles = measureAngles(landmarks);
  const lower = exerciseName.toLowerCase();
  if (lower.includes("squat")) return angles.knee;
  if (movement === "plank") return angles.hip;
  return angles.elbow;
}

export function faultCueForMovement(movement: FormMovementId, faultText: string): string {
  if (/sag/i.test(faultText)) return "Keep hips level!";
  if (/shallow|depth|half-rep|lockout/i.test(faultText)) {
    if (movement === "push-up" || movement === "pike-push-up") return "Drop your chest lower!";
    if (movement === "squat") return "Sit deeper into the squat!";
    if (movement === "pull-up") return "Pull higher — chin over the bar!";
    if (movement === "dip") return "Lower until shoulders dip below elbows!";
  }
  if (/pike/i.test(faultText)) return "Drive hips up — stay in a pike!";
  if (!faultText.trim() || /No major fault/i.test(faultText)) {
    return "Controlled descent — keep tension.";
  }
  return "Reset your form — check the angle overlay.";
}

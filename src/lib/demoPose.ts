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

/** Normalized rep cycle 0 = top/lockout, 0.5 = bottom, 1 = top again. */
export function demoRepWave(elapsedMs: number, periodMs = 2400): number {
  const cycle = (elapsedMs % periodMs) / periodMs;
  return (1 - Math.cos(cycle * Math.PI * 2)) / 2;
}

export function landmarksForDemo(
  movement: FormMovementId,
  wave: number,
  fault: boolean,
): Landmark[] {
  const landmarks: Landmark[] = Array.from({ length: 33 }, () => point(0.5, 0.5));
  const depth = fault ? wave * 0.55 : wave;

  switch (movement) {
    case "push-up":
    case "pike-push-up": {
      const isPike = movement === "pike-push-up";
      const shoulderY = isPike ? 0.48 : 0.46;
      const hipY = isPike ? lerp(0.26, fault ? 0.42 : 0.38, 1 - wave) : lerp(0.46, fault ? 0.58 : 0.46, fault ? 0.35 : 0);
      const elbowX = lerp(0.28, 0.17, depth);
      const elbowY = lerp(0.49, 0.67, depth);
      const wristX = lerp(0.2, 0.34, depth);
      const wristY = lerp(0.52, 0.8, depth);
      landmarks[POSE.leftShoulder] = point(0.3, shoulderY);
      landmarks[POSE.rightShoulder] = point(0.34, shoulderY + 0.04);
      landmarks[POSE.leftElbow] = point(elbowX, elbowY);
      landmarks[POSE.rightElbow] = point(elbowX + 0.04, elbowY + 0.04);
      landmarks[POSE.leftWrist] = point(wristX, wristY);
      landmarks[POSE.rightWrist] = point(wristX + 0.04, wristY + 0.04);
      landmarks[POSE.leftHip] = point(0.52, hipY);
      landmarks[POSE.rightHip] = point(0.56, hipY + 0.04);
      landmarks[POSE.leftKnee] = point(0.68, isPike ? 0.48 : 0.46);
      landmarks[POSE.rightKnee] = point(0.72, isPike ? 0.52 : 0.5);
      landmarks[POSE.leftAnkle] = point(0.84, isPike ? 0.68 : 0.46);
      landmarks[POSE.rightAnkle] = point(0.88, isPike ? 0.72 : 0.5);
      break;
    }
    case "squat": {
      const drop = fault ? depth * 0.45 : depth;
      const kneeY = lerp(0.72, 0.58, drop);
      const hipY = lerp(0.54, fault ? 0.52 : 0.48, drop);
      landmarks[POSE.leftShoulder] = point(0.42, 0.28);
      landmarks[POSE.rightShoulder] = point(0.58, 0.28);
      landmarks[POSE.leftElbow] = point(0.38, 0.4);
      landmarks[POSE.rightElbow] = point(0.62, 0.4);
      landmarks[POSE.leftWrist] = point(0.36, 0.5);
      landmarks[POSE.rightWrist] = point(0.64, 0.5);
      landmarks[POSE.leftHip] = point(0.46, hipY);
      landmarks[POSE.rightHip] = point(0.54, hipY);
      landmarks[POSE.leftKnee] = point(0.42, kneeY);
      landmarks[POSE.rightKnee] = point(0.58, kneeY);
      landmarks[POSE.leftAnkle] = point(0.44, 0.88);
      landmarks[POSE.rightAnkle] = point(0.56, 0.88);
      break;
    }
    case "pull-up": {
      const pull = depth;
      landmarks[POSE.leftShoulder] = point(0.42, 0.26);
      landmarks[POSE.rightShoulder] = point(0.58, 0.26);
      landmarks[POSE.leftElbow] = point(lerp(0.38, 0.34, pull), lerp(0.38, 0.3, pull));
      landmarks[POSE.rightElbow] = point(lerp(0.62, 0.66, pull), lerp(0.38, 0.3, pull));
      landmarks[POSE.leftWrist] = point(0.4, lerp(0.22, 0.16, pull));
      landmarks[POSE.rightWrist] = point(0.6, lerp(0.22, 0.16, pull));
      landmarks[POSE.leftHip] = point(0.46, 0.54);
      landmarks[POSE.rightHip] = point(0.54, 0.54);
      landmarks[POSE.leftKnee] = point(0.46, 0.76);
      landmarks[POSE.rightKnee] = point(0.54, 0.76);
      landmarks[POSE.leftAnkle] = point(0.46, 0.92);
      landmarks[POSE.rightAnkle] = point(0.54, 0.92);
      break;
    }
    case "dip": {
      const dip = depth;
      landmarks[POSE.leftShoulder] = point(0.42, 0.32);
      landmarks[POSE.rightShoulder] = point(0.58, 0.32);
      landmarks[POSE.leftElbow] = point(lerp(0.4, fault ? 0.38 : 0.32, dip), lerp(0.42, 0.48, dip));
      landmarks[POSE.rightElbow] = point(lerp(0.6, fault ? 0.62 : 0.68, dip), lerp(0.42, 0.48, dip));
      landmarks[POSE.leftWrist] = point(0.42, lerp(0.52, 0.56, dip));
      landmarks[POSE.rightWrist] = point(0.58, lerp(0.52, 0.56, dip));
      landmarks[POSE.leftHip] = point(0.46, 0.6);
      landmarks[POSE.rightHip] = point(0.54, 0.6);
      landmarks[POSE.leftKnee] = point(0.46, 0.78);
      landmarks[POSE.rightKnee] = point(0.54, 0.78);
      landmarks[POSE.leftAnkle] = point(0.46, 0.92);
      landmarks[POSE.rightAnkle] = point(0.54, 0.92);
      break;
    }
    case "plank": {
      const sag = fault ? 0.12 : 0;
      const shoulderY = 0.5;
      const ankleY = 0.5;
      const hipY = 0.5 + sag + Math.sin(wave * Math.PI * 2) * 0.008;
      landmarks[POSE.leftShoulder] = point(0.28, shoulderY);
      landmarks[POSE.rightShoulder] = point(0.32, shoulderY + 0.04);
      landmarks[POSE.leftElbow] = point(0.24, 0.6);
      landmarks[POSE.rightElbow] = point(0.28, 0.64);
      landmarks[POSE.leftWrist] = point(0.2, 0.68);
      landmarks[POSE.rightWrist] = point(0.24, 0.72);
      landmarks[POSE.leftHip] = point(0.52, hipY);
      landmarks[POSE.rightHip] = point(0.56, hipY + 0.04);
      landmarks[POSE.leftKnee] = point(0.68, lerp(0.5, 0.56, sag * 3));
      landmarks[POSE.rightKnee] = point(0.72, lerp(0.5, 0.58, sag * 3));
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
    if (movement === "pull-up") return "Pull higher — full lockout!";
    if (movement === "dip") return "Lower until shoulders dip below elbows!";
  }
  if (/pike/i.test(faultText)) return "Drive hips up — stay in a pike!";
  return "Reset your form — check the angle overlay.";
}
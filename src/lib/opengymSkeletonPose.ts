import * as THREE from "three";
import type { TutorialMove, TutorialPose } from "@/lib/tutorialMoves";
import { poseFor } from "@/lib/tutorialMoves";

const POSE_BONES = [
  "root",
  "spine01",
  "spine02",
  "spine03",
  "upperarm01L",
  "upperarm01R",
  "lowerarm01L",
  "lowerarm01R",
  "upperleg01L",
  "upperleg01R",
  "lowerleg01L",
  "lowerleg01R",
  "clavicleL",
  "clavicleR",
] as const;

type PoseBoneName = (typeof POSE_BONES)[number];

export type BoneRestMap = Map<PoseBoneName, { rotation: THREE.Euler; position: THREE.Vector3 }>;

export function collectBones(root: THREE.Object3D): Map<string, THREE.Bone> {
  const map = new Map<string, THREE.Bone>();
  root.traverse((child) => {
    if (child instanceof THREE.Bone) {
      map.set(child.name, child);
    }
  });
  return map;
}

export function captureBoneRestPose(bones: Map<string, THREE.Bone>): BoneRestMap {
  const rest: BoneRestMap = new Map();
  for (const name of POSE_BONES) {
    const bone = bones.get(name);
    if (!bone) continue;
    rest.set(name, {
      rotation: bone.rotation.clone(),
      position: bone.position.clone(),
    });
  }
  return rest;
}

function addRotZ(
  bones: Map<string, THREE.Bone>,
  rest: BoneRestMap,
  name: PoseBoneName,
  delta: number,
): void {
  const bone = bones.get(name);
  const snapshot = rest.get(name);
  if (!bone || !snapshot) return;
  bone.rotation.z = snapshot.rotation.z + delta;
}

function addRotX(
  bones: Map<string, THREE.Bone>,
  rest: BoneRestMap,
  name: PoseBoneName,
  delta: number,
): void {
  const bone = bones.get(name);
  const snapshot = rest.get(name);
  if (!bone || !snapshot) return;
  bone.rotation.x = snapshot.rotation.x + delta;
}

function resetManipulatedBones(bones: Map<string, THREE.Bone>, rest: BoneRestMap): void {
  for (const [name, snapshot] of rest) {
    const bone = bones.get(name);
    if (!bone) continue;
    bone.rotation.copy(snapshot.rotation);
    bone.position.copy(snapshot.position);
  }
}

export function applyTutorialPoseToSkeleton(
  bones: Map<string, THREE.Bone>,
  rest: BoneRestMap,
  move: TutorialMove,
  phase: number,
  verticalScale: number,
): TutorialPose {
  const pose = poseFor(move, phase);
  resetManipulatedBones(bones, rest);

  const root = bones.get("root");
  const rootRest = rest.get("root");
  if (root && rootRest) {
    root.position.y = rootRest.position.y + (pose.rootY - 0.85) * verticalScale;
    root.position.z = rootRest.position.z + pose.bodyOffsetZ * verticalScale;
    root.rotation.x = rootRest.rotation.x + pose.bodyRotX;
    root.rotation.y = rootRest.rotation.y + pose.bodyRotY;
    root.rotation.z = rootRest.rotation.z + pose.bodyRotZ;
  }

  addRotZ(bones, rest, "upperarm01L", pose.upperArmL);
  addRotZ(bones, rest, "upperarm01R", pose.upperArmR);
  addRotZ(bones, rest, "lowerarm01L", pose.forearmL - pose.upperArmL);
  addRotZ(bones, rest, "lowerarm01R", pose.forearmR - pose.upperArmR);

  addRotX(bones, rest, "upperleg01L", pose.thighL);
  addRotX(bones, rest, "upperleg01R", pose.thighR);
  addRotX(bones, rest, "lowerleg01L", pose.shinL - pose.thighL);
  addRotX(bones, rest, "lowerleg01R", pose.shinR - pose.thighR);

  if (move === "dip") {
    addRotX(bones, rest, "spine02", 0.22);
  }
  if (move === "pike-push-up") {
    addRotX(bones, rest, "spine03", -0.35);
  }
  if (move === "handstand") {
    const sway = Math.sin(phase * Math.PI * 2);
    const micro = Math.sin(phase * Math.PI * 4) * 0.015;
    if (root && rootRest) {
      root.rotation.z = rootRest.rotation.z + pose.bodyRotZ + sway * 0.05;
      root.rotation.x = rootRest.rotation.x + pose.bodyRotX + micro;
    }
    addRotX(bones, rest, "spine02", micro * 2);
  }
  if (move === "l-sit") {
    const breath = Math.sin(phase * Math.PI * 2) * 0.02;
    addRotX(bones, rest, "spine02", breath);
  }

  for (const bone of bones.values()) {
    bone.updateMatrix();
  }

  return pose;
}
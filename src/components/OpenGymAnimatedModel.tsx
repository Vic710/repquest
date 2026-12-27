"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  applyTutorialPoseToSkeleton,
  captureBoneRestPose,
  collectBones,
  type BoneRestMap,
} from "@/lib/opengymSkeletonPose";
import {
  glbModelUrlForMove,
  OPENGYM_RIG_URL,
  poseFor,
  usesBakedOpenGymClip,
  type TutorialMove,
  type TutorialProp,
} from "@/lib/tutorialMoves";

function centerModelOnFloor(object: THREE.Object3D, targetHeight = 1.65): number {
  object.position.set(0, 0, 0);
  object.scale.set(1, 1, 1);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return 1;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.x = -center.x;
  object.position.z = -center.z;
  const scale = targetHeight / Math.max(size.x, size.y, size.z);
  object.scale.setScalar(scale);
  object.updateMatrixWorld(true);
  const grounded = new THREE.Box3().setFromObject(object);
  object.position.y -= grounded.min.y;
  return scale;
}

function framingHeightForMove(move: TutorialMove): number {
  switch (move) {
    case "push-up":
    case "plank":
      return 1.55;
    case "pull-up":
    case "handstand":
      return 1.72;
    case "dip":
      return 1.58;
    case "pike-push-up":
    case "l-sit":
      return 1.48;
    default:
      return 1.62;
  }
}

function tuneStudioMaterials(object: THREE.Object3D): void {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    child.castShadow = true;
    child.receiveShadow = true;
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      material.emissive.setHex(0x000000);
      material.emissiveIntensity = 0;
      material.color.setHex(0xe2e8f0);
      material.metalness = 0.08;
      material.roughness = 0.55;
    }
  });
}

function MovementProps({ prop }: { prop: TutorialProp }) {
  const metal = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#94a3b8", metalness: 0.88, roughness: 0.22 }),
    [],
  );
  const mat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.9 }),
    [],
  );

  if (prop === "pullup-bar") {
    return (
      <group position={[0, 2.2, 0]}>
        <mesh material={metal} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.04, 0.04, 1.75, 24]} />
        </mesh>
        <mesh position={[-0.82, -0.15, 0]} material={metal}>
          <boxGeometry args={[0.08, 0.35, 0.08]} />
        </mesh>
        <mesh position={[0.82, -0.15, 0]} material={metal}>
          <boxGeometry args={[0.08, 0.35, 0.08]} />
        </mesh>
      </group>
    );
  }
  if (prop === "parallel-bars") {
    return (
      <group>
        {[-0.52, 0.52].map((x) => (
          <group key={x} position={[x, 0.92, 0]}>
            <mesh material={metal}>
              <cylinderGeometry args={[0.035, 0.035, 1.1, 20]} />
            </mesh>
            <mesh position={[0, -0.5, 0]} material={metal}>
              <boxGeometry args={[0.07, 0.05, 0.07]} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (prop === "floor-mat") {
    return (
      <mesh position={[0, 0.012, 0]} material={mat} receiveShadow>
        <boxGeometry args={[1.6, 0.024, 1.1]} />
      </mesh>
    );
  }
  return null;
}

interface OpenGymAnimatedModelProps {
  move: TutorialMove;
  playing: boolean;
  speed: number;
  phase: number;
  highlight: string;
  onPhaseChange?: (phase: number) => void;
}

export function OpenGymAnimatedModel({
  move,
  playing,
  speed,
  phase,
  onPhaseChange,
}: OpenGymAnimatedModelProps) {
  const url = glbModelUrlForMove(move);
  const baked = usesBakedOpenGymClip(move);
  const { scene, animations } = useGLTF(url);
  const invalidate = useThree((state) => state.invalidate);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const clock = useRef(phase);
  const lastPhaseEmitRef = useRef(0);
  const bonesRef = useRef<Map<string, THREE.Bone> | null>(null);
  const boneRestRef = useRef<BoneRestMap | null>(null);
  const layoutScaleRef = useRef(1);

  const model = useMemo(() => {
    const clone = cloneSkeleton(scene);
    tuneStudioMaterials(clone);
    return clone;
  }, [scene]);

  useEffect(() => {
    clock.current = phase;
    if (!playing) invalidate();
  }, [phase, playing, invalidate]);

  useEffect(() => {
    layoutScaleRef.current = centerModelOnFloor(model, framingHeightForMove(move));
  }, [model, move]);

  useEffect(() => {
    if (!baked) {
      const bones = collectBones(model);
      bonesRef.current = bones;
      boneRestRef.current = captureBoneRestPose(bones);
      const initialPose = poseFor(move, phase);
      applyTutorialPoseToSkeleton(
        bones,
        boneRestRef.current,
        move,
        phase,
        layoutScaleRef.current,
      );
      model.traverse((child) => {
        if (child instanceof THREE.SkinnedMesh && child.skeleton) {
          child.skeleton.calculateInverses();
          child.skeleton.update();
        }
      });
      model.updateMatrixWorld(true);
      invalidate();
      return undefined;
    }

    if (!animations.length) return undefined;
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(animations[0]!);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.play();
    action.paused = true;
    const duration = action.getClip().duration || 1;
    action.time = phase * duration;
    mixer.update(0);
    mixerRef.current = mixer;
    actionRef.current = action;
    clock.current = phase;
    invalidate();
    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [model, animations, move, phase, baked, invalidate]);

  const prop: TutorialProp = poseFor(move, phase).prop;

  useFrame((_, delta) => {
    if (baked) {
      const action = actionRef.current;
      const mixer = mixerRef.current;
      if (!action || !mixer) return;
      const duration = action.getClip().duration || 1;
      if (playing) {
        const step = Math.min(delta, 0.05);
        clock.current = (clock.current + (step * speed) / duration) % 1;
        if (onPhaseChange) {
          const now = performance.now();
          if (now - lastPhaseEmitRef.current >= 100) {
            lastPhaseEmitRef.current = now;
            onPhaseChange(clock.current);
          }
        }
      } else {
        clock.current = phase;
      }
      action.time = clock.current * duration;
      mixer.update(0);
      return;
    }

    const bones = bonesRef.current;
    const rest = boneRestRef.current;
    if (!bones || !rest) return;

    if (playing) {
      const step = Math.min(delta, 0.05);
      clock.current = (clock.current + step * speed * 0.65) % 1;
      if (onPhaseChange) {
        const now = performance.now();
        if (now - lastPhaseEmitRef.current >= 100) {
          lastPhaseEmitRef.current = now;
          onPhaseChange(clock.current);
        }
      }
    } else {
      clock.current = phase;
    }

    applyTutorialPoseToSkeleton(bones, rest, move, clock.current, layoutScaleRef.current);
    model.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh && child.skeleton) {
        child.skeleton.update();
      }
    });
    model.updateMatrixWorld(true);
  });

  return (
    <group>
      <MovementProps prop={prop} />
      <primitive object={model} />
    </group>
  );
}

for (const preloadUrl of [
  OPENGYM_RIG_URL,
  "/models/opengym3d/push_up.glb",
  "/models/opengym3d/squat.glb",
  "/models/opengym3d/plank.glb",
  "/models/opengym3d/pistol_squat.glb",
]) {
  useGLTF.preload(preloadUrl);
}
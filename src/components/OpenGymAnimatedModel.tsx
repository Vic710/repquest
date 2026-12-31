"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { glbModelUrlForMove, type TutorialMove } from "@/lib/tutorialMoves";
import { applyMuscleHighlight } from "@/lib/muscleHighlight3d";
import type { MuscleMapEntry } from "@/lib/skillMuscles";

function centerModelOnFloor(object: THREE.Object3D, targetHeight = 1.65): void {
  object.position.set(0, 0, 0);
  object.scale.set(1, 1, 1);
  object.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(object);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.x = -center.x;
  object.position.z = -center.z;
  const scale = targetHeight / Math.max(size.x, size.y, size.z);
  object.scale.setScalar(scale);
  object.updateMatrixWorld(true);
  const grounded = new THREE.Box3().setFromObject(object);
  object.position.y -= grounded.min.y;
}

function framingHeightForMove(move: TutorialMove): number {
  return move === "push-up" || move === "plank" ? 1.55 : 1.5;
}

interface OpenGymAnimatedModelProps {
  move: TutorialMove;
  playing: boolean;
  speed: number;
  phase: number;
  highlight: string;
  muscles?: MuscleMapEntry | null;
  onPhaseChange?: (phase: number) => void;
}

export function OpenGymAnimatedModel({
  move,
  playing,
  speed,
  phase,
  muscles = null,
  onPhaseChange,
}: OpenGymAnimatedModelProps) {
  const url = glbModelUrlForMove(move) ?? "/models/opengym3d/push_up.glb";
  const { scene, animations } = useGLTF(url);
  const invalidate = useThree((state) => state.invalidate);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const clock = useRef(phase);
  const lastPhaseEmitRef = useRef(0);

  const model = useMemo(() => {
    const clone = cloneSkeleton(scene);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child instanceof THREE.SkinnedMesh) {
          child.geometry = child.geometry.clone();
          const materials = Array.isArray(child.material) ? child.material : [child.material];
          const cloned = materials.map((material) => material.clone());
          child.material = Array.isArray(child.material) ? cloned : cloned[0]!;
        }
      }
    });
    applyMuscleHighlight(clone, muscles);
    return clone;
  }, [scene, muscles]);

  useEffect(() => {
    clock.current = phase;
    if (!playing) invalidate();
  }, [phase, playing, invalidate]);

  useEffect(() => {
    if (!animations.length) return undefined;
    const mixer = new THREE.AnimationMixer(model);
    const action = mixer.clipAction(animations[0]!);
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.play();
    action.paused = true;
    const duration = action.getClip().duration || 1;
    action.time = 0.5 * duration;
    mixer.update(0);
    centerModelOnFloor(model, framingHeightForMove(move));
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
  }, [model, animations, move, phase, invalidate]);

  useFrame((_, delta) => {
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
  });

  return <primitive object={model} />;
}
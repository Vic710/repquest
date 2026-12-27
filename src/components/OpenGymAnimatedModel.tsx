"use client";

import { useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { glbModelUrlForMove, type TutorialMove } from "@/lib/tutorialMoves";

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
  highlight,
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
    const clone = scene.clone(true);
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    centerModelOnFloor(clone);
    return clone;
  }, [scene]);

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
    mixerRef.current = mixer;
    actionRef.current = action;
    return () => {
      mixer.stopAllAction();
      mixerRef.current = null;
      actionRef.current = null;
    };
  }, [model, animations]);

  useEffect(() => {
    const emissiveIntensity = highlight ? 0.42 : 0.08;
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) {
          material.emissive.set(highlight ? "#f97316" : "#1a1a1a");
          material.emissiveIntensity = emissiveIntensity;
        }
      }
    });
  }, [model, highlight]);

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
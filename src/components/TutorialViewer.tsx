"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import { useMemo, useRef } from "react";
import type { Group } from "three";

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

export const CORE_TUTORIAL_MOVES: { id: TutorialMove; label: string }[] = [
  { id: "push-up", label: "Push-ups" },
  { id: "squat", label: "Squats" },
  { id: "pull-up", label: "Pull-ups" },
  { id: "plank", label: "Plank" },
  { id: "dip", label: "Dips" },
  { id: "pike-push-up", label: "Pike Push-ups" },
];

interface TutorialViewerProps {
  move: TutorialMove;
  playing: boolean;
  speed: number;
  phase: number;
  highlight: string;
}

function Figure({ move, playing, speed, phase, highlight }: TutorialViewerProps) {
  const group = useRef<Group>(null);
  const clock = useRef(phase);

  useFrame((_, delta) => {
    if (playing) {
      clock.current = (clock.current + delta * speed * 0.35) % 1;
    } else {
      clock.current = phase;
    }
    if (group.current) {
      group.current.rotation.y = Math.sin(clock.current * Math.PI * 2) * 0.15;
    }
  });

  const pose = useMemo(() => poseFor(move, phase), [move, phase]);

  return (
    <group ref={group} position={[0, pose.rootY - 0.18, 0]} rotation={[pose.tilt, 0, 0]} scale={1.34}>
      <mesh position={[0, 1.35, 0]}>
        <sphereGeometry args={[0.16, 24, 24]} />
        <meshStandardMaterial color="#f4f7fb" />
      </mesh>
      <mesh position={[0, 0.95, 0]}>
        <capsuleGeometry args={[0.16, 0.55, 8, 16]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <Limb position={[-0.28, 1.05, 0]} rotation={[0, 0, pose.arm]} color={highlight === "shoulder" || highlight === "elbow" ? "#b8ff2c" : "#93a0b5"} />
      <Limb position={[0.28, 1.05, 0]} rotation={[0, 0, -pose.arm]} color={highlight === "shoulder" || highlight === "elbow" ? "#b8ff2c" : "#93a0b5"} />
      <Limb position={[-0.12, 0.45, 0]} rotation={[pose.leg, 0, 0]} color={highlight === "hip" || highlight === "knee" ? "#34d399" : "#93a0b5"} />
      <Limb position={[0.12, 0.45, 0]} rotation={[pose.leg, 0, 0]} color={highlight === "hip" || highlight === "knee" ? "#34d399" : "#93a0b5"} />
    </group>
  );
}

function Limb({
  position,
  rotation,
  color,
}: {
  position: [number, number, number];
  rotation: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <capsuleGeometry args={[0.06, 0.42, 6, 12]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
    </mesh>
  );
}

function poseFor(move: TutorialMove, phase: number) {
  const wave = Math.sin(phase * Math.PI);
  switch (move) {
    case "pull-up":
      return { rootY: 0.16 + wave * 0.16, arm: 0.2 + wave * 1.4, leg: 0.1, tilt: 0 };
    case "push-up":
      return { rootY: 0.02, arm: 0.4 + wave * 0.8, leg: 1.45, tilt: 1.25 };
    case "dip":
      return { rootY: 0.35 - wave * 0.25, arm: 0.3 + wave * 1.1, leg: 0.2, tilt: 0 };
    case "squat":
      return { rootY: 0.22 - wave * 0.14, arm: 0.7, leg: 0.15 + wave * 1.15, tilt: 0 };
    case "plank":
      return { rootY: 0.0, arm: 1.15, leg: 1.5, tilt: 1.35 };
    case "pike-push-up":
      return { rootY: 0.08, arm: 0.35 + wave * 0.9, leg: 0.85, tilt: 0.55 };
    case "l-sit":
      return { rootY: 0.25, arm: 0.1, leg: 1.5, tilt: 0 };
    case "handstand":
      return { rootY: 0.15, arm: 3.0, leg: 3.0, tilt: 0 };
    case "pistol":
      return { rootY: 0.2, arm: 0.8, leg: 0.2 + wave * 1.2, tilt: 0 };
  }
}

export function TutorialViewer(props: TutorialViewerProps) {
  return (
    <div
      className="relative h-[280px] w-full overflow-hidden rounded-xl bg-[#0b1018] md:h-[380px]"
      style={{ width: "100%" }}
    >
      <Canvas
        camera={{ position: [1.25, 1.38, 2.7], fov: 40 }}
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        <ambientLight intensity={0.7} />
        <directionalLight position={[3, 5, 2]} intensity={1.4} />
        <Figure {...props} />
        <Grid args={[8, 8]} cellColor="#1f2937" sectionColor="#b8ff2c" fadeDistance={12} />
        <OrbitControls enablePan={false} target={[0, 1.18, 0]} />
      </Canvas>
    </div>
  );
}

export function moveForNode(nodeId: string, track: string): TutorialMove {
  if (nodeId.includes("pike") || nodeId.includes("hspu")) return "pike-push-up";
  if (nodeId.includes("plank")) return "plank";
  if (nodeId.includes("l-sit") || nodeId.includes("lsit")) return "l-sit";
  if (nodeId.includes("handstand") || nodeId.includes("hs")) return "handstand";
  if (nodeId.includes("pistol")) return "pistol";
  if (nodeId.includes("squat") || track === "legs") return "squat";
  if (nodeId.includes("dip")) return "dip";
  if (track === "push") return "push-up";
  return "pull-up";
}

export function highlightForMove(move: TutorialMove): string {
  if (move === "l-sit" || move === "pistol" || move === "squat" || move === "plank") {
    return "hip";
  }
  return "elbow";
}

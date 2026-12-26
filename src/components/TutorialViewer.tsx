"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import { useRef, useState } from "react";
import type { Group } from "three";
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
};

export function movementPhaseLabel(move: TutorialMove, phase: number): string {
  if (move === "plank" || move === "l-sit") return "Isometric · Hold";
  if (phase < 0.22) return "Eccentric · Lowering";
  if (phase < 0.38) return "Bottom · Pause";
  if (phase < 0.78) return "Concentric · Drive";
  return "Lockout";
}

export function formMovementIdFromTutorial(move: TutorialMove): FormMovementId | null {
  if (move === "l-sit" || move === "handstand" || move === "pistol") return null;
  return move;
}

interface TutorialViewerProps {
  move: TutorialMove;
  playing: boolean;
  speed: number;
  phase: number;
  highlight: string;
  onPhaseChange?: (phase: number) => void;
}

function Figure({ move, playing, speed, phase, highlight, onPhaseChange }: TutorialViewerProps) {
  const group = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const clock = useRef(phase);

  useFrame((_, delta) => {
    if (playing) {
      clock.current = (clock.current + delta * speed * 0.35) % 1;
      onPhaseChange?.(clock.current);
    } else {
      clock.current = phase;
    }
    const pose = poseFor(move, clock.current);
    if (group.current) {
      group.current.position.y = pose.rootY - 0.18;
      group.current.rotation.x = pose.tilt;
      group.current.rotation.y = Math.sin(clock.current * Math.PI * 2) * 0.15;
    }
    if (leftArm.current) leftArm.current.rotation.z = pose.arm;
    if (rightArm.current) rightArm.current.rotation.z = -pose.arm;
    if (leftLeg.current) leftLeg.current.rotation.x = pose.leg;
    if (rightLeg.current) rightLeg.current.rotation.x = pose.leg;
  });

  const initial = poseFor(move, phase);

  return (
    <group ref={group} position={[0, initial.rootY - 0.18, 0]} rotation={[initial.tilt, 0, 0]} scale={1.34}>
      <mesh position={[0, 1.35, 0]}>
        <sphereGeometry args={[0.16, 24, 24]} />
        <meshStandardMaterial color="#f4f7fb" />
      </mesh>
      <mesh position={[0, 0.95, 0]}>
        <capsuleGeometry args={[0.16, 0.55, 8, 16]} />
        <meshStandardMaterial color="#1f2937" />
      </mesh>
      <group ref={leftArm} position={[-0.28, 1.05, 0]} rotation={[0, 0, initial.arm]}>
        <LimbMesh color={highlight === "shoulder" || highlight === "elbow" ? "#C8F135" : "#94A0B4"} />
      </group>
      <group ref={rightArm} position={[0.28, 1.05, 0]} rotation={[0, 0, -initial.arm]}>
        <LimbMesh color={highlight === "shoulder" || highlight === "elbow" ? "#C8F135" : "#94A0B4"} />
      </group>
      <group ref={leftLeg} position={[-0.12, 0.45, 0]} rotation={[initial.leg, 0, 0]}>
        <LimbMesh color={highlight === "hip" || highlight === "knee" ? "#34d399" : "#94A0B4"} />
      </group>
      <group ref={rightLeg} position={[0.12, 0.45, 0]} rotation={[initial.leg, 0, 0]}>
        <LimbMesh color={highlight === "hip" || highlight === "knee" ? "#34d399" : "#94A0B4"} />
      </group>
    </group>
  );
}

function LimbMesh({ color }: { color: string }) {
  return (
    <mesh>
      <capsuleGeometry args={[0.06, 0.42, 6, 12]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
    </mesh>
  );
}

function poseFor(move: TutorialMove, phase: number) {
  const wave = (1 - Math.cos(phase * Math.PI * 2)) / 2;
  switch (move) {
    case "pull-up":
      return { rootY: 0.16 + wave * 0.16, arm: 0.2 + wave * 1.4, leg: 0.1, tilt: 0 };
    case "push-up":
      return { rootY: 0.15, arm: 0.4 + wave * 0.8, leg: 1.4, tilt: 0 };
    case "dip":
      return { rootY: 0.35 - wave * 0.25, arm: 0.3 + wave * 1.1, leg: 0.2, tilt: 0 };
    case "squat":
      return { rootY: 0.22 - wave * 0.14, arm: 0.75, leg: 0.2 + wave * 1.15, tilt: 0 };
    case "plank":
      return { rootY: 0.12, arm: 1.2, leg: 1.48, tilt: 0 };
    case "pike-push-up":
      return { rootY: 0.18, arm: 0.35 + wave * 0.95, leg: 0.95, tilt: 0 };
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
        <Grid args={[8, 8]} cellColor="#1f2937" sectionColor="#C8F135" fadeDistance={12} />
        <OrbitControls enablePan={false} target={[0, 1.18, 0]} />
      </Canvas>
    </div>
  );
}

export interface Exercise3DViewerProps {
  move: TutorialMove;
  title?: string;
  onOpenFormChecker?: (exerciseId: string) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5] as const;

export function Exercise3DViewer({ move, title, onOpenFormChecker }: Exercise3DViewerProps) {
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [phase, setPhase] = useState(0);
  const muscles = TARGET_MUSCLES[move];
  const phaseLabel = movementPhaseLabel(move, phase);
  const formId = formMovementIdFromTutorial(move);

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      {title ? (
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl md:text-4xl">{title}</h2>
      ) : null}
      {muscles ? (
        <div className="rq-pill-scroll mt-2 max-w-full">
          <span className="shrink-0 text-xs uppercase tracking-wider text-[#94A0B4]">Primary</span>
          {muscles.primary.map((label) => (
            <span
              key={label}
              className="min-h-[36px] shrink-0 rounded-full bg-[#C8F135]/15 px-3 py-1 text-xs font-semibold text-[#eaffb0]"
            >
              {label}
            </span>
          ))}
          <span className="shrink-0 text-xs uppercase tracking-wider text-[#94A0B4]">Secondary</span>
          {muscles.secondary.map((label) => (
            <span
              key={label}
              className="min-h-[36px] shrink-0 rounded-full border border-white/15 px-3 py-1 text-xs text-[#cbd5e1]"
            >
              {label}
            </span>
          ))}
        </div>
      ) : null}
      <div className="mt-3 flex max-w-full flex-wrap items-center gap-2">
        <span className="rounded-full border border-[#34d399]/40 bg-[#34d399]/10 px-3 py-1.5 text-xs font-semibold text-[#a7f3d0]">
          {phaseLabel}
        </span>
        <div className="rq-pill-scroll flex-1">
          {SPEED_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setSpeed(option)}
              className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-xs font-semibold ${
                speed === option
                  ? "bg-[#C8F135] text-[#0A0C10]"
                  : "border border-white/15 bg-white/5 text-[#eaffb0]"
              }`}
            >
              {option}×
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setPlaying((value) => !value)}
          className="min-h-[44px] shrink-0 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold"
        >
          {playing ? "Pause" : "Play"}
        </button>
        {formId && onOpenFormChecker ? (
          <button
            type="button"
            onClick={() => onOpenFormChecker(formId)}
            className="min-h-[44px] shrink-0 rounded-full bg-[#C8F135] px-4 py-2 text-xs font-bold text-[#0A0C10]"
          >
            Check my form →
          </button>
        ) : null}
      </div>
      <div className="mt-3">
        <TutorialViewer
          move={move}
          playing={playing}
          speed={speed}
          phase={phase}
          highlight={highlightForMove(move)}
          onPhaseChange={setPhase}
        />
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.01}
        value={phase}
        onChange={(event) => {
          setPlaying(false);
          setPhase(Number(event.target.value));
        }}
        className="mt-3 h-11 w-full max-w-full"
        aria-label="Scrub animation phase"
      />
    </div>
  );
}

export function moveForNode(nodeId: string, track: string): TutorialMove {
  if (nodeId.includes("vsit") || nodeId === "vsit") return "l-sit";
  if (nodeId.includes("front-lever") || nodeId.includes("front_lever")) return "plank";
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
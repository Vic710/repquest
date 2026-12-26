"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import { useEffect, useRef, useState } from "react";
import type { Group, PerspectiveCamera } from "three";
import type { LanguageCode } from "@/lib/types";
import { speakWithPreferredVoice } from "@/lib/ttsClient";
import {
  CAMERA_PRESETS,
  CORE_TUTORIAL_MOVES,
  FORM_GUIDE_BY_MOVE,
  TARGET_MUSCLES,
  formMovementIdFromTutorial,
  getVideoTutorialForMove,
  highlightForMove,
  movementPhaseLabel,
  youtubeEmbedSrc,
  youtubeThumbnailUrl,
  type CameraPresetId,
  type TutorialMove,
} from "@/lib/tutorialMoves";

export type { TutorialMove };
export {
  CORE_TUTORIAL_MOVES,
  TARGET_MUSCLES,
  formMovementIdFromTutorial,
  highlightForMove,
  moveForNode,
  movementPhaseLabel,
  isProxiedTutorialRig,
} from "@/lib/tutorialMoves";

type ViewMode = "video" | "beta3d";

interface TutorialViewerProps {
  move: TutorialMove;
  playing: boolean;
  speed: number;
  phase: number;
  highlight: string;
  cameraPreset: CameraPresetId;
  onPhaseChange?: (phase: number) => void;
}

function CameraRig({ preset }: { preset: CameraPresetId }) {
  const { camera } = useThree();
  useEffect(() => {
    const spec = CAMERA_PRESETS[preset];
    camera.position.set(spec.position[0], spec.position[1], spec.position[2]);
    if ("fov" in camera) {
      (camera as PerspectiveCamera).fov = spec.fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(spec.target[0], spec.target[1], spec.target[2]);
  }, [camera, preset]);
  const target = CAMERA_PRESETS[preset].target;
  return <OrbitControls enablePan={false} target={target} minDistance={0.9} maxDistance={3.2} />;
}

function JointRing({ position, active }: { position: [number, number, number]; active: boolean }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[0.055, 16, 16]} />
      <meshStandardMaterial
        color={active ? "#C8F135" : "#4b5563"}
        emissive={active ? "#C8F135" : "#1f2937"}
        emissiveIntensity={active ? 0.85 : 0.15}
      />
    </mesh>
  );
}

function Figure({ move, playing, speed, phase, highlight, onPhaseChange }: TutorialViewerProps) {
  const group = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftLeg = useRef<Group>(null);
  const rightLeg = useRef<Group>(null);
  const clock = useRef(phase);
  const lastPhaseEmitRef = useRef(0);
  const lastPhaseLabelRef = useRef("");

  useFrame((_, delta) => {
    if (playing) {
      clock.current = (clock.current + delta * speed * 0.35) % 1;
      if (onPhaseChange) {
        const label = movementPhaseLabel(move, clock.current);
        const now = performance.now();
        if (label !== lastPhaseLabelRef.current || now - lastPhaseEmitRef.current >= 100) {
          lastPhaseLabelRef.current = label;
          lastPhaseEmitRef.current = now;
          onPhaseChange(clock.current);
        }
      }
    } else {
      clock.current = phase;
    }
    const pose = poseFor(move, clock.current);
    if (group.current) {
      group.current.position.y = pose.rootY - 0.12;
      group.current.rotation.x = pose.tilt;
      group.current.rotation.y = Math.sin(clock.current * Math.PI * 2) * 0.08;
    }
    if (leftArm.current) leftArm.current.rotation.z = pose.arm;
    if (rightArm.current) rightArm.current.rotation.z = -pose.arm;
    if (leftLeg.current) leftLeg.current.rotation.x = pose.leg;
    if (rightLeg.current) rightLeg.current.rotation.x = pose.leg;
  });

  const initial = poseFor(move, phase);
  const hipActive = highlight === "hip" || highlight === "knee";
  const armActive = highlight === "elbow" || highlight === "shoulder";

  return (
    <group
      ref={group}
      position={[0, initial.rootY - 0.12, 0]}
      rotation={[initial.tilt, 0, 0]}
      scale={1.72}
    >
      <mesh position={[0, 1.38, 0]}>
        <sphereGeometry args={[0.14, 24, 24]} />
        <meshStandardMaterial color="#e5e7eb" metalness={0.2} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <capsuleGeometry args={[0.19, 0.52, 8, 16]} />
        <meshStandardMaterial color="#3f4654" metalness={0.35} roughness={0.45} />
      </mesh>
      <group ref={leftArm} position={[-0.3, 1.06, 0]} rotation={[0, 0, initial.arm]}>
        <LimbMesh active={armActive} />
        <JointRing position={[0, -0.22, 0]} active={armActive} />
      </group>
      <group ref={rightArm} position={[0.3, 1.06, 0]} rotation={[0, 0, -initial.arm]}>
        <LimbMesh active={armActive} />
        <JointRing position={[0, -0.22, 0]} active={armActive} />
      </group>
      <JointRing position={[-0.3, 1.06, 0]} active={armActive} />
      <JointRing position={[0.3, 1.06, 0]} active={armActive} />
      <group ref={leftLeg} position={[-0.11, 0.48, 0]} rotation={[initial.leg, 0, 0]}>
        <LimbMesh active={hipActive} />
        <JointRing position={[0, -0.24, 0]} active={hipActive} />
      </group>
      <group ref={rightLeg} position={[0.11, 0.48, 0]} rotation={[initial.leg, 0, 0]}>
        <LimbMesh active={hipActive} />
        <JointRing position={[0, -0.24, 0]} active={hipActive} />
      </group>
      <JointRing position={[-0.11, 0.48, 0]} active={hipActive} />
      <JointRing position={[0.11, 0.48, 0]} active={hipActive} />
    </group>
  );
}

function LimbMesh({ active }: { active: boolean }) {
  const color = active ? "#C8F135" : "#9ca3af";
  return (
    <mesh>
      <capsuleGeometry args={[0.07, 0.4, 6, 12]} />
      <meshStandardMaterial
        color={color}
        emissive={active ? "#C8F135" : "#374151"}
        emissiveIntensity={active ? 0.55 : 0.12}
        metalness={0.25}
        roughness={0.4}
      />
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
      return { rootY: 0.06, arm: 0.92, leg: -1.35, tilt: -0.08 };
    case "handstand":
      return { rootY: 0.15, arm: 3.0, leg: 3.0, tilt: 0 };
    case "pistol":
      return { rootY: 0.2, arm: 0.8, leg: 0.2 + wave * 1.2, tilt: 0 };
  }
}

export function TutorialViewer(props: TutorialViewerProps) {
  const spec = CAMERA_PRESETS[props.cameraPreset];
  return (
    <div
      className="relative h-[300px] w-full overflow-hidden rounded-xl bg-[#070b12] md:h-[400px]"
      style={{ width: "100%" }}
    >
      <Canvas
        frameloop={props.playing ? "always" : "demand"}
        camera={{
          position: spec.position,
          fov: spec.fov,
          near: 0.1,
          far: 20,
        }}
        style={{ width: "100%", height: "100%", display: "block" }}
      >
        <color attach="background" args={["#070b12"]} />
        <ambientLight intensity={0.42} />
        <directionalLight position={[4, 6, 3]} intensity={2.1} />
        <directionalLight position={[-3, 4, -2]} intensity={0.9} color="#93c5fd" />
        <pointLight position={[0, 2.2, 2]} intensity={0.35} color="#C8F135" />
        <Figure {...props} />
        <Grid
          args={[6, 6]}
          cellColor="#1e293b"
          sectionColor="#334155"
          fadeDistance={8}
          position={[0, -0.02, 0]}
        />
        <CameraRig preset={props.cameraPreset} />
      </Canvas>
    </div>
  );
}

function FormCheckpointsPanel({ move }: { move: TutorialMove }) {
  const guide = FORM_GUIDE_BY_MOVE[move];
  return (
    <article className="mt-4 rounded-2xl border border-white/[0.08] bg-[#0A0B0E]/80 p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8F135]">
        Form checkpoints
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#94A0B4]">
            Alignment & angles
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-[#e2e8f0]">
            {guide.alignmentCues.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-[#c5d0e0]">
            {guide.jointAngles.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#94A0B4]">
            Phase breakdown
          </h3>
          <ul className="mt-2 space-y-3 text-sm">
            {guide.phases.map((phase) => (
              <li key={phase.title}>
                <p className="font-semibold text-[#F4F6F8]">{phase.title}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#c5d0e0]">
                  {phase.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#94A0B4]">
        Common mistakes
      </h3>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-[#fca5a5]">
        {guide.mistakes.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="mt-4 grid gap-2 text-sm md:grid-cols-2">
        <p>
          <span className="text-[#94A0B4]">Regression · </span>
          {guide.regression}
        </p>
        <p>
          <span className="text-[#94A0B4]">Progression · </span>
          {guide.progression}
        </p>
      </div>
    </article>
  );
}

function CoachVideoPanel({
  move,
  languageCode,
}: {
  move: TutorialMove;
  languageCode: LanguageCode;
}) {
  const tutorial = getVideoTutorialForMove(move);
  const guide = FORM_GUIDE_BY_MOVE[move];
  const [hearing, setHearing] = useState(false);

  if (!tutorial) {
    return (
      <p className="mt-3 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
        Verified coach video is unavailable for this move — check back after the next content drop.
      </p>
    );
  }

  const embed = youtubeEmbedSrc(tutorial.videoId);
  const poster = youtubeThumbnailUrl(tutorial.videoId);

  async function hearCues() {
    setHearing(true);
    try {
      await speakWithPreferredVoice(guide.voiceCueScript, languageCode);
    } finally {
      setHearing(false);
    }
  }

  return (
    <>
      <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-xl border border-white/[0.08] bg-black">
        <iframe
          title={tutorial.title}
          src={embed}
          className="absolute inset-0 h-full w-full"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="eager"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-0"
          style={{ backgroundImage: `url(${poster})` }}
          aria-hidden
        />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#F4F6F8]">{tutorial.title}</p>
          <p className="text-xs text-[#94A0B4]">Channel · {tutorial.creator}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={hearing}
            onClick={() => void hearCues()}
            className="min-h-[44px] rounded-full border border-[#C8F135]/40 bg-[#C8F135]/10 px-4 text-xs font-bold text-[#eaffb0] disabled:opacity-50"
          >
            {hearing ? "Speaking…" : "Hear cues"}
          </button>
          <a
            href={tutorial.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#C8F135] px-4 text-xs font-bold text-[#0A0C10]"
          >
            Open on YouTube
          </a>
        </div>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-[#c5d0e0]">{tutorial.cuesHint}</p>
      <FormCheckpointsPanel move={move} />
    </>
  );
}

export interface Exercise3DViewerProps {
  move: TutorialMove;
  title?: string;
  languageCode?: LanguageCode;
  proxyReference?: boolean;
  onOpenFormChecker?: (exerciseId: string) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5] as const;
const CAMERA_OPTIONS: { id: CameraPresetId; label: string }[] = [
  { id: "side", label: "Side" },
  { id: "front", label: "Front" },
  { id: "threeQuarter", label: "3/4" },
];

export function Exercise3DViewer({
  move,
  title,
  languageCode = "en-IN",
  proxyReference = false,
  onOpenFormChecker,
}: Exercise3DViewerProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("video");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [phase, setPhase] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>("side");
  const muscles = TARGET_MUSCLES[move];
  const phaseLabel = movementPhaseLabel(move, phase);
  const formId = formMovementIdFromTutorial(move);

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      <p className="text-xs uppercase tracking-[0.24em] text-[#C8F135]">Form Guide</p>
      {title ? (
        <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl md:text-4xl">{title}</h2>
      ) : null}
      {proxyReference ? (
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#94A0B4]">
          <span className="rounded-full border border-[#C8F135]/35 bg-[#C8F135]/10 px-2.5 py-0.5 text-[#eaffb0]">
            Closest skill match
          </span>
        </p>
      ) : null}

      <div
        className="mt-3 flex rounded-2xl border border-white/[0.08] bg-[#0A0B0E] p-1"
        role="tablist"
        aria-label="Tutorial view"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "video"}
          onClick={() => setViewMode("video")}
          className={`min-h-[44px] flex-1 rounded-xl px-3 text-xs font-bold ${
            viewMode === "video" ? "bg-[#C8F135] text-[#0A0C10]" : "text-[#94A0B4]"
          }`}
        >
          Coach Video
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === "beta3d"}
          onClick={() => setViewMode("beta3d")}
          className={`min-h-[44px] flex-1 rounded-xl px-3 text-xs font-bold ${
            viewMode === "beta3d" ? "bg-white/10 text-[#F4F6F8]" : "text-[#94A0B4]"
          }`}
        >
          3D Angle Preview (Beta)
        </button>
      </div>

      {viewMode === "video" ? (
        <CoachVideoPanel move={move} languageCode={languageCode} />
      ) : (
        <>
          <p className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs leading-relaxed text-[#94A0B4]">
            <span className="font-semibold text-[#C8F135]">Beta</span> · Procedural angle preview —
            full 3D motion-capture models coming soon.
          </p>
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
            <span className="rounded-full border border-[#C8F135]/40 bg-[#C8F135]/10 px-3 py-1.5 text-xs font-semibold text-[#eaffb0]">
              {phaseLabel}
            </span>
            <div className="rq-pill-scroll flex flex-wrap gap-1">
              {CAMERA_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setCameraPreset(option.id)}
                  className={`min-h-[40px] shrink-0 rounded-full px-3 text-xs font-semibold ${
                    cameraPreset === option.id
                      ? "bg-white/15 text-[#F4F6F8]"
                      : "border border-white/10 text-[#94A0B4]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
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
              cameraPreset={cameraPreset}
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
        </>
      )}
    </div>
  );
}
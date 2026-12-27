"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid, OrbitControls } from "@react-three/drei";
import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import type { Group, PerspectiveCamera } from "three";
import type { LanguageCode } from "@/lib/types";
import { speakWithPreferredVoice } from "@/lib/ttsClient";
import {
  ORBIT_CONTROL_LIMITS,
  cameraPresetForMove,
  CORE_TUTORIAL_MOVES,
  FORM_GUIDE_BY_MOVE,
  TARGET_MUSCLES,
  formMovementIdFromTutorial,
  getVideoTutorialForMove,
  highlightForMove,
  jointAngleHudLines,
  movementPhaseLabel,
  poseFor,
  youtubeEmbedSrc,
  youtubeThumbnailUrl,
  type CameraPresetId,
  type TutorialMove,
  type TutorialPose,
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

export { poseFor, CAMERA_PRESETS, ORBIT_CONTROL_LIMITS } from "@/lib/tutorialMoves";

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

function CameraRig({ preset, move }: { preset: CameraPresetId; move: TutorialMove }) {
  const { camera } = useThree();
  const spec = cameraPresetForMove(preset, move);
  useEffect(() => {
    camera.position.set(spec.position[0], spec.position[1], spec.position[2]);
    if ("fov" in camera) {
      (camera as PerspectiveCamera).fov = spec.fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(spec.target[0], spec.target[1], spec.target[2]);
  }, [camera, preset, move, spec.position, spec.target, spec.fov]);
  return (
    <OrbitControls
      enablePan={false}
      target={spec.target}
      minDistance={ORBIT_CONTROL_LIMITS.minDistance}
      maxDistance={ORBIT_CONTROL_LIMITS.maxDistance}
    />
  );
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

const METAL_DARK = "#2a3140";

function LimbSegment({
  length,
  radius,
  active,
  position,
}: {
  length: number;
  radius: number;
  active: boolean;
  position: [number, number, number];
}) {
  const color = active ? "#C8F135" : "#9ca3af";
  return (
    <mesh position={position}>
      <capsuleGeometry args={[radius, length, 6, 12]} />
      <meshStandardMaterial
        color={color}
        emissive={active ? "#C8F135" : "#374151"}
        emissiveIntensity={active ? 0.55 : 0.12}
        metalness={0.28}
        roughness={0.42}
      />
    </mesh>
  );
}

function SceneProps({ move }: { move: TutorialMove }) {
  const prop = poseFor(move, 0).prop;
  if (prop === "none") return null;
  if (prop === "pullup-bar") {
    return (
      <group>
        <mesh position={[-0.55, 1.88, 0]} castShadow>
          <boxGeometry args={[0.06, 0.36, 0.06]} />
          <meshStandardMaterial color={METAL_DARK} metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0.55, 1.88, 0]} castShadow>
          <boxGeometry args={[0.06, 0.36, 0.06]} />
          <meshStandardMaterial color={METAL_DARK} metalness={0.85} roughness={0.25} />
        </mesh>
        <mesh position={[0, 2.04, 0]} castShadow>
          <boxGeometry args={[1.35, 0.05, 0.05]} />
          <meshStandardMaterial color={METAL_DARK} metalness={0.9} roughness={0.2} />
        </mesh>
      </group>
    );
  }
  if (prop === "parallel-bars") {
    const barY = move === "l-sit" ? 0.72 : 1.02;
    return (
      <group>
        <mesh position={[-0.28, barY, 0]} castShadow>
          <boxGeometry args={[0.05, 0.04, 0.45]} />
          <meshStandardMaterial color={METAL_DARK} metalness={0.88} roughness={0.22} />
        </mesh>
        <mesh position={[0.28, barY, 0]} castShadow>
          <boxGeometry args={[0.05, 0.04, 0.45]} />
          <meshStandardMaterial color={METAL_DARK} metalness={0.88} roughness={0.22} />
        </mesh>
      </group>
    );
  }
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]} receiveShadow>
      <planeGeometry args={[2.4, 1.4]} />
      <meshStandardMaterial color="#1a2233" metalness={0.15} roughness={0.75} />
    </mesh>
  );
}

function applyPoseToRig(
  body: Group | null,
  lUpper: Group | null,
  lFore: Group | null,
  rUpper: Group | null,
  rFore: Group | null,
  lThigh: Group | null,
  lShin: Group | null,
  rThigh: Group | null,
  rShin: Group | null,
  pose: TutorialPose,
) {
  if (body) {
    body.position.y = pose.rootY;
    body.rotation.set(pose.bodyRotX, pose.bodyRotY, pose.bodyRotZ);
  }
  if (lUpper) lUpper.rotation.z = pose.upperArmL;
  if (lFore) lFore.rotation.z = pose.forearmL;
  if (rUpper) rUpper.rotation.z = pose.upperArmR;
  if (rFore) rFore.rotation.z = pose.forearmR;
  if (lThigh) lThigh.rotation.x = pose.thighL;
  if (lShin) lShin.rotation.x = pose.shinL;
  if (rThigh) rThigh.rotation.x = pose.thighR;
  if (rShin) rShin.rotation.x = pose.shinR;
}

function Figure({ move, playing, speed, phase, highlight, onPhaseChange }: TutorialViewerProps) {
  const body = useRef<Group>(null);
  const lUpper = useRef<Group>(null);
  const lFore = useRef<Group>(null);
  const rUpper = useRef<Group>(null);
  const rFore = useRef<Group>(null);
  const lThigh = useRef<Group>(null);
  const lShin = useRef<Group>(null);
  const rThigh = useRef<Group>(null);
  const rShin = useRef<Group>(null);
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
    applyPoseToRig(
      body.current,
      lUpper.current,
      lFore.current,
      rUpper.current,
      rFore.current,
      lThigh.current,
      lShin.current,
      rThigh.current,
      rShin.current,
      pose,
    );
  });

  const initial = poseFor(move, phase);
  const hipActive = highlight === "hip" || highlight === "knee";
  const armActive = highlight === "elbow" || highlight === "shoulder";

  return (
    <>
      <SceneProps move={move} />
      <group ref={body} position={[0, initial.rootY, 0]} rotation={[initial.bodyRotX, 0, 0]} scale={1}>
        <mesh position={[0, 1.1, 0]}>
          <capsuleGeometry args={[0.17, 0.42, 8, 16]} />
          <meshStandardMaterial color="#3f4654" metalness={0.35} roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.9, 0]}>
          <capsuleGeometry args={[0.14, 0.08, 6, 12]} />
          <meshStandardMaterial color="#4b5563" metalness={0.3} roughness={0.5} />
        </mesh>
        <mesh position={[0, 1.38, 0]}>
          <sphereGeometry args={[0.12, 20, 20]} />
          <meshStandardMaterial color="#e5e7eb" metalness={0.2} roughness={0.35} />
        </mesh>

        <group ref={lUpper} position={[-0.22, 1.14, 0]} rotation={[0, 0, initial.upperArmL]}>
          <LimbSegment length={0.22} radius={0.055} active={armActive} position={[0, -0.14, 0]} />
          <JointRing position={[0, 0, 0]} active={armActive} />
          <group ref={lFore} position={[0, -0.28, 0]} rotation={[0, 0, initial.forearmL]}>
            <LimbSegment length={0.2} radius={0.048} active={armActive} position={[0, -0.12, 0]} />
            <JointRing position={[0, 0, 0]} active={armActive} />
          </group>
        </group>

        <group ref={rUpper} position={[0.22, 1.14, 0]} rotation={[0, 0, initial.upperArmR]}>
          <LimbSegment length={0.22} radius={0.055} active={armActive} position={[0, -0.14, 0]} />
          <JointRing position={[0, 0, 0]} active={armActive} />
          <group ref={rFore} position={[0, -0.28, 0]} rotation={[0, 0, initial.forearmR]}>
            <LimbSegment length={0.2} radius={0.048} active={armActive} position={[0, -0.12, 0]} />
            <JointRing position={[0, 0, 0]} active={armActive} />
          </group>
        </group>

        <group ref={lThigh} position={[-0.1, 0.84, 0]} rotation={[initial.thighL, 0, 0]}>
          <LimbSegment length={0.26} radius={0.062} active={hipActive} position={[0, -0.16, 0]} />
          <JointRing position={[0, 0, 0]} active={hipActive} />
          <group ref={lShin} position={[0, -0.32, 0]} rotation={[initial.shinL, 0, 0]}>
            <LimbSegment length={0.24} radius={0.052} active={hipActive} position={[0, -0.14, 0]} />
            <JointRing position={[0, 0, 0]} active={hipActive} />
          </group>
        </group>

        <group ref={rThigh} position={[0.1, 0.84, 0]} rotation={[initial.thighR, 0, 0]}>
          <LimbSegment length={0.26} radius={0.062} active={hipActive} position={[0, -0.16, 0]} />
          <JointRing position={[0, 0, 0]} active={hipActive} />
          <group ref={rShin} position={[0, -0.32, 0]} rotation={[initial.shinR, 0, 0]}>
            <LimbSegment length={0.24} radius={0.052} active={hipActive} position={[0, -0.14, 0]} />
            <JointRing position={[0, 0, 0]} active={hipActive} />
          </group>
        </group>
      </group>
    </>
  );
}

class Preview3DErrorBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function Preview3DFallback() {
  return (
    <div className="flex h-full min-h-[300px] flex-col items-center justify-center gap-2 px-4 text-center md:min-h-[400px]">
      <p className="text-sm font-semibold text-[#e2e8f0]">3D preview unavailable</p>
      <p className="max-w-xs text-xs leading-relaxed text-[#94A0B4]">
        This device paused WebGL. Reload the page or switch to Coach Video — your form checkpoints are
        still below.
      </p>
    </div>
  );
}

export function TutorialViewer(props: TutorialViewerProps) {
  const spec = cameraPresetForMove(props.cameraPreset, props.move);
  const [webglFailed, setWebglFailed] = useState(false);
  const pose = poseFor(props.move, props.phase);
  const hudLines = jointAngleHudLines(props.move, pose);

  if (webglFailed) {
    return (
      <div className="relative h-[300px] w-full overflow-hidden rounded-xl bg-[#070b12] md:h-[400px]">
        <Preview3DFallback />
      </div>
    );
  }

  return (
    <div
      className="relative h-[300px] w-full overflow-hidden rounded-xl bg-[#070b12] md:h-[400px]"
      style={{ width: "100%" }}
    >
      <div
        className="pointer-events-none absolute left-2 top-2 z-10 max-w-[calc(100%-1rem)] rounded-lg border border-white/10 bg-black/55 px-2 py-1.5 backdrop-blur-sm"
        aria-live="polite"
      >
        {hudLines.map((line) => (
          <p key={line} className="text-[10px] font-semibold leading-snug text-[#eaffb0]">
            {line}
          </p>
        ))}
      </div>
      <Preview3DErrorBoundary onError={() => setWebglFailed(true)}>
        <Canvas
          frameloop={props.playing ? "always" : "demand"}
          camera={{
            position: spec.position,
            fov: spec.fov,
            near: 0.1,
            far: 30,
          }}
          style={{ width: "100%", height: "100%", display: "block" }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const onLost = (event: Event) => {
              event.preventDefault();
              setWebglFailed(true);
            };
            canvas.addEventListener("webglcontextlost", onLost, { once: true });
          }}
        >
          <color attach="background" args={["#070b12"]} />
          <ambientLight intensity={0.45} />
          <directionalLight position={[4, 6, 3]} intensity={2.1} />
          <directionalLight position={[-3, 4, -2]} intensity={0.9} color="#93c5fd" />
          <pointLight position={[0, 2.2, 2]} intensity={0.35} color="#C8F135" />
          <Figure {...props} />
          <Grid
            args={[8, 8]}
            cellColor="#1e293b"
            sectionColor="#334155"
            fadeDistance={12}
            position={[0, 0, 0]}
          />
          <CameraRig preset={props.cameraPreset} move={props.move} />
        </Canvas>
      </Preview3DErrorBoundary>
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

function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#94A0B4]">
        {label}
      </span>
      <div
        className="inline-flex shrink-0 flex-wrap gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1"
        role="group"
        aria-label={label}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={`min-h-[44px] shrink-0 rounded-lg px-3 text-xs font-semibold ${
              value === option.value
                ? "bg-[#C8F135] text-[#0A0C10]"
                : "text-[#94A0B4] hover:text-[#e2e8f0]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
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
          3D Angle Preview
        </button>
      </div>

      {viewMode === "video" ? (
        <CoachVideoPanel move={move} languageCode={languageCode} />
      ) : (
        <>
          <p className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-2 text-xs leading-relaxed text-[#94A0B4]">
            Drag the stick figure to see key joint angles for this movement.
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
          <div className="mt-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="shrink-0 rounded-full border border-[#C8F135]/40 bg-[#C8F135]/10 px-3 py-1.5 text-xs font-semibold text-[#eaffb0]">
                {phaseLabel}
              </span>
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
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
              <SegmentedControl
                label="Camera"
                options={CAMERA_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                value={cameraPreset}
                onChange={setCameraPreset}
              />
              <SegmentedControl
                label="Speed"
                options={SPEED_OPTIONS.map((s) => ({ value: String(s), label: `${s}×` }))}
                value={String(speed)}
                onChange={(v) => setSpeed(Number(v) as (typeof SPEED_OPTIONS)[number])}
              />
            </div>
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
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-[#94A0B4]">
              <span className="font-semibold uppercase tracking-wide">Phase</span>
              <span className="truncate text-right text-[#e2e8f0]">
                {phaseLabel} · {Math.round(phase * 100)}%
              </span>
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
              className="touch-none h-11 w-full max-w-full cursor-pointer"
              aria-label="Scrub animation phase"
            />
          </div>
        </>
      )}
    </div>
  );
}
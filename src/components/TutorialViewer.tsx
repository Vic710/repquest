"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { Grid, Html, OrbitControls } from "@react-three/drei";
import { Component, Suspense, useEffect, useState, type ReactNode } from "react";
import type { PerspectiveCamera } from "three";
import { OpenGymAnimatedModel } from "@/components/OpenGymAnimatedModel";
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
  has3DModelForMove,
  highlightForMove,
  jointAngleHudLines,
  movementPhaseLabel,
  poseFor,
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
  onTogglePlay?: () => void;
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

function GltfLoadingFallback() {
  return (
    <Html center>
      <p className="rounded-lg border border-white/10 bg-black/70 px-3 py-2 text-xs font-semibold text-[#e2e8f0]">
        Loading 3D model…
      </p>
    </Html>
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
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center gap-2 px-4 text-center md:min-h-[380px]">
      <p className="text-sm font-semibold text-[#e2e8f0]">3D preview unavailable</p>
      <p className="max-w-xs text-xs leading-relaxed text-[#9b9993]">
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

  if (!has3DModelForMove(props.move)) {
    return null;
  }

  if (webglFailed) {
    return (
      <div
        className="rq-stage-3d relative h-[320px] w-full overflow-hidden rounded-xl md:h-[380px]"
        data-no-tab-swipe=""
      >
        <Preview3DFallback />
      </div>
    );
  }

  return (
    <div
      className="rq-stage-3d relative h-[320px] w-full overflow-hidden rounded-xl md:h-[380px]"
      data-no-tab-swipe=""
      style={{ width: "100%" }}
    >
      <div
        className="pointer-events-none absolute left-3 top-3 z-10 max-w-[58%] rounded-lg border border-white/10 bg-black/55 px-2 py-1.5 backdrop-blur-sm"
        aria-live="polite"
      >
        {hudLines.map((line) => (
          <p key={line} className="text-[10px] font-semibold leading-snug text-[#fdba74]">
            {line}
          </p>
        ))}
      </div>
      {props.onTogglePlay ? (
        <div className="absolute right-3 top-3 z-20">
          <button
            type="button"
            onClick={props.onTogglePlay}
            className="min-h-[40px] rounded-full border border-white/15 bg-black/60 px-3 text-xs font-semibold text-[#F8FAFC] backdrop-blur-sm"
          >
            {props.playing ? "Pause" : "Play"}
          </button>
        </div>
      ) : null}
      <p className="pointer-events-none absolute bottom-2 right-2 z-10 text-[10px] font-medium text-[#9b9993]">
        Drag to orbit
      </p>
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
          <color attach="background" args={["#111110"]} />
          <ambientLight intensity={0.38} />
          <directionalLight position={[5, 7, 4]} intensity={2.6} castShadow />
          <directionalLight position={[-4, 3, -3]} intensity={0.95} color="#93c5fd" />
          <directionalLight position={[-2, 4, 5]} intensity={0.75} color="#fbbf24" />
          <Suspense key={props.move} fallback={<GltfLoadingFallback />}>
            <OpenGymAnimatedModel
              move={props.move}
              playing={props.playing}
              speed={props.speed}
              phase={props.phase}
              highlight={props.highlight}
              onPhaseChange={props.onPhaseChange}
            />
          </Suspense>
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
    <article className="mt-4 rounded-2xl border border-white/[0.08] bg-[#111110]/80 p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
        Form checkpoints
      </p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9b9993]">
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
          <h3 className="text-xs font-semibold uppercase tracking-wide text-[#9b9993]">
            Phase breakdown
          </h3>
          <ul className="mt-2 space-y-3 text-sm">
            {guide.phases.map((phase) => (
              <li key={phase.title}>
                <p className="font-semibold text-[#f5f4f0]">{phase.title}</p>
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
      <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#9b9993]">
        Common mistakes
      </h3>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-[#fca5a5]">
        {guide.mistakes.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="mt-4 grid gap-2 text-sm md:grid-cols-2">
        <p>
          <span className="text-[#9b9993]">Regression · </span>
          {guide.regression}
        </p>
        <p>
          <span className="text-[#9b9993]">Progression · </span>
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
          <p className="truncate font-semibold text-[#f5f4f0]">{tutorial.title}</p>
          <p className="text-xs text-[#9b9993]">Channel · {tutorial.creator}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={hearing}
            onClick={() => void hearCues()}
            className="min-h-[44px] rounded-full border border-[#ea580c]/40 bg-[#ea580c]/10 px-4 text-xs font-bold text-[#fdba74] disabled:opacity-50"
          >
            {hearing ? "Speaking…" : "Hear cues"}
          </button>
          <a
            href={tutorial.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#ea580c] px-4 text-xs font-bold text-white"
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
      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">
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
                ? "bg-[#ea580c] text-white"
                : "text-[#9b9993] hover:text-[#e2e8f0]"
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
  const show3dPreview = has3DModelForMove(move);
  const [viewMode, setViewMode] = useState<ViewMode>("video");
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [phase, setPhase] = useState(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>("side");
  const muscles = TARGET_MUSCLES[move];
  const phaseLabel = movementPhaseLabel(move, phase);
  const formId = formMovementIdFromTutorial(move);

  useEffect(() => {
    if (!has3DModelForMove(move)) {
      setViewMode("video");
    }
  }, [move]);

  return (
    <div className="w-full max-w-full overflow-x-hidden">
      <p className="text-xs uppercase tracking-[0.24em] text-[#ea580c]">Form Guide</p>
      {title ? (
        <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl md:text-4xl">{title}</h2>
      ) : null}
      {proxyReference ? (
        <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
          <span className="rounded-full border border-[#ea580c]/35 bg-[#ea580c]/10 px-2.5 py-0.5 text-[#fdba74]">
            Closest skill match
          </span>
        </p>
      ) : null}

      {show3dPreview ? (
        <div
          className="mt-3 flex rounded-2xl border border-white/[0.08] bg-[#111110] p-1"
          role="tablist"
          aria-label="Tutorial view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "video"}
            onClick={() => setViewMode("video")}
            className={`min-h-[44px] flex-1 rounded-xl px-3 text-xs font-bold ${
              viewMode === "video" ? "bg-[#ea580c] text-white" : "text-[#9b9993]"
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
              viewMode === "beta3d" ? "bg-white/10 text-[#f5f4f0]" : "text-[#9b9993]"
            }`}
          >
            3D Angle Preview
          </button>
        </div>
      ) : null}

      {!show3dPreview || viewMode === "video" ? (
        <CoachVideoPanel move={move} languageCode={languageCode} />
      ) : (
        <div className="mt-3 space-y-4">
          <TutorialViewer
            move={move}
            playing={playing}
            speed={speed}
            phase={phase}
            highlight={highlightForMove(move)}
            cameraPreset={cameraPreset}
            onPhaseChange={setPhase}
            onTogglePlay={() => setPlaying((value) => !value)}
          />
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-[#9b9993]">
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
          {muscles ? (
            <div className="rq-pill-scroll max-w-full pr-6">
              {muscles.primary.map((label) => (
                <span
                  key={label}
                  className="min-h-[36px] shrink-0 rounded-xl bg-[#ea580c]/15 px-3 py-1 text-xs font-semibold text-[#fdba74]"
                >
                  {label}
                </span>
              ))}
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
          {formId && onOpenFormChecker ? (
            <button
              type="button"
              onClick={() => onOpenFormChecker(formId)}
              className="min-h-[48px] w-full rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white sm:w-auto"
            >
              Check my form →
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
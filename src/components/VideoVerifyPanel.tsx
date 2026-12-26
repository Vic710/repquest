"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VerifiedSetPill } from "@/components/VerifiedBadge";
import {
  demoRepWave,
  DEMO_REP_PERIOD_MS,
  landmarksForDemo,
  primaryAngleForExercise,
} from "@/lib/demoPose";
import { analyzeForm, FORM_MOVEMENTS, type FormMovementId, type Landmark } from "@/lib/pose";
import {
  HysteresisRepCounter,
  bodyLineScore,
  configForExercise,
  type RepSnapshot,
} from "@/lib/rep-counter";
import {
  SAMPLE_CLIP_DURATION_MS,
  averageFormScore,
  computeVerificationVerdict,
  validateVideoUploadFile,
} from "@/lib/videoVerify";

const WASM_ROOT = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

const SURFACE = "#12151C";
const ACCENT = "#C8F135";

const CONNECTIONS: [number, number][] = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [25, 27],
  [24, 26],
  [26, 28],
];

export interface VideoVerifyResult {
  reps: number;
  avgFormScore: number;
  isVerified: boolean;
  faults: string[];
  exercise: string;
}

interface VideoVerifyPanelProps {
  movement: FormMovementId;
  exercise: string;
  busy: boolean;
  onLogVerified: (result: VideoVerifyResult) => void;
  onCoachBreakdown: (result: VideoVerifyResult) => void;
}

export function VideoVerifyPanel({
  movement,
  exercise,
  busy,
  onLogVerified,
  onCoachBreakdown,
}: VideoVerifyPanelProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const landmarkerRef = useRef<{
    detect: (source: HTMLVideoElement | HTMLImageElement | ImageBitmap) => {
      landmarks: Landmark[][];
    };
    close: () => void;
  } | null>(null);
  const counterRef = useRef(new HysteresisRepCounter(configForExercise(exercise)));
  const formSamplesRef = useRef<number[]>([]);
  const faultsRef = useRef<string[]>([]);
  const tickRef = useRef(0);
  const sampleStartRef = useRef(0);
  const clipObjectUrlRef = useRef<string | null>(null);

  const [status, setStatus] = useState("Drop a clip or try the sample workout.");
  const [analyzeProgress, setAnalyzeProgress] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [sampleMode, setSampleMode] = useState(false);
  const [hasUploadedClip, setHasUploadedClip] = useState(false);
  const [sampleCanvasPinned, setSampleCanvasPinned] = useState(false);
  const [reps, setReps] = useState<RepSnapshot>({
    phase: "TOP",
    reps: 0,
    angle: null,
    formScore: 100,
  });
  const [result, setResult] = useState<VideoVerifyResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    counterRef.current = new HysteresisRepCounter(configForExercise(exercise));
    setReps({ phase: "TOP", reps: 0, angle: null, formScore: 100 });
    setResult(null);
    formSamplesRef.current = [];
    faultsRef.current = [];
    setAnalyzeProgress(0);
  }, [exercise, movement]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);
        const landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: "GPU" },
          runningMode: "IMAGE",
          numPoses: 1,
        });
        if (!cancelled) {
          landmarkerRef.current = landmarker;
        } else {
          landmarker.close();
        }
      } catch {
        if (!cancelled) {
          setStatus("Pose model unavailable — sample mode still runs the rep pipeline.");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
      landmarkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (clipObjectUrlRef.current) {
        URL.revokeObjectURL(clipObjectUrlRef.current);
        clipObjectUrlRef.current = null;
      }
    };
  }, []);

  const drawFrame = useCallback(
    (landmarks: Landmark[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const nextReport = analyzeForm(landmarks, exercise);
      const faultActive = nextReport.faults.some((line) => !/No major fault/i.test(line));
      if (faultActive && nextReport.faults[0]) {
        faultsRef.current = [...new Set([...faultsRef.current, nextReport.faults[0]])].slice(
          0,
          4,
        );
      }

      ctx.fillStyle = SURFACE;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = faultActive ? "#f59e0b" : ACCENT;
      ctx.lineWidth = faultActive ? 3.5 : 2.5;
      for (const [a, b] of CONNECTIONS) {
        const start = landmarks[a];
        const end = landmarks[b];
        if (!start || !end) continue;
        ctx.beginPath();
        ctx.moveTo(start.x * canvas.width, start.y * canvas.height);
        ctx.lineTo(end.x * canvas.width, end.y * canvas.height);
        ctx.stroke();
      }
      ctx.fillStyle = faultActive ? "#f87171" : ACCENT;
      for (const landmark of landmarks) {
        ctx.beginPath();
        ctx.arc(landmark.x * canvas.width, landmark.y * canvas.height, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      const line = bodyLineScore(
        landmarks[11]?.y ?? 0.3,
        landmarks[23]?.y ?? 0.5,
        landmarks[27]?.y ?? 0.8,
      );
      const angle = primaryAngleForExercise(movement, landmarks, exercise);
      tickRef.current += 33;
      const snap = counterRef.current.step(angle, tickRef.current, Math.round((line + 100) / 2));
      setReps(snap);
      if (snap.formScore != null) {
        formSamplesRef.current.push(snap.formScore);
      }

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "13px ui-sans-serif, system-ui, sans-serif";
      ctx.fillText(`Elbow ${nextReport.angles.elbow}°`, 14, 22);
      ctx.fillText(`Shoulder ${nextReport.angles.shoulder}°`, 14, 40);
    },
    [exercise, movement],
  );

  const finishAnalysis = useCallback((progress = 1, fromSample = false) => {
    setAnalyzeProgress(progress);
    setAnalyzing(false);
    setPlaying(false);
    if (fromSample) setSampleCanvasPinned(true);
    setSampleMode(false);
    const snap = counterRef.current.snapshot();
    const avg = Math.round(averageFormScore(formSamplesRef.current));
    const verdict = computeVerificationVerdict({ reps: snap.reps, avgFormScore: avg });
    const payload: VideoVerifyResult = {
      reps: snap.reps,
      avgFormScore: avg,
      isVerified: verdict.isVerified,
      faults: faultsRef.current,
      exercise,
    };
    setResult(payload);
    setStatus(verdict.summaryCue);
  }, [exercise]);

  async function runVideoAnalysis() {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker || !video.duration || !Number.isFinite(video.duration)) {
      setUploadError("Load a video clip first.");
      return;
    }
    setUploadError(null);
    setResult(null);
    setAnalyzing(true);
    setPlaying(true);
    formSamplesRef.current = [];
    faultsRef.current = [];
    counterRef.current = new HysteresisRepCounter(configForExercise(exercise));
    tickRef.current = 0;
    video.currentTime = 0;
    await video.play();

    const stepMs = 100;
    const durationMs = video.duration * 1000;
    let elapsed = 0;

    await new Promise<void>((resolve) => {
      const timer = window.setInterval(() => {
        if (elapsed >= durationMs) {
          window.clearInterval(timer);
          video.pause();
          resolve();
          return;
        }
        const landmarks = landmarker.detect(video).landmarks[0];
        if (landmarks) drawFrame(landmarks);
        elapsed += stepMs;
        video.currentTime = Math.min(video.duration - 0.05, elapsed / 1000);
        setAnalyzeProgress(Math.min(1, elapsed / durationMs));
      }, stepMs);
    });

    finishAnalysis(1);
  }

  function startSampleClip() {
    setSampleMode(true);
    setSampleCanvasPinned(false);
    setUploadError(null);
    setResult(null);
    setAnalyzing(true);
    setPlaying(true);
    formSamplesRef.current = [];
    faultsRef.current = [];
    counterRef.current = new HysteresisRepCounter(configForExercise(exercise));
    tickRef.current = 0;
    sampleStartRef.current = performance.now();
    setStatus("Sample clip — watch reps count through the same verifier.");
  }

  useEffect(() => {
    if (!sampleMode || !analyzing) return;
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - sampleStartRef.current;
      const progress = Math.min(1, elapsed / SAMPLE_CLIP_DURATION_MS);
      setAnalyzeProgress(progress);
      const wave = demoRepWave(elapsed, movement === "plank" ? 3200 : DEMO_REP_PERIOD_MS);
      const landmarks = landmarksForDemo(movement, wave, false);
      drawFrame(landmarks);
      if (elapsed >= SAMPLE_CLIP_DURATION_MS) {
        finishAnalysis(1, true);
      }
    }, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [sampleMode, analyzing, drawFrame, movement, finishAnalysis]);

  async function onPickFile(file: File) {
    setUploadError(null);
    const check = validateVideoUploadFile(file);
    if (!check.ok) {
      setUploadError(check.message);
      return;
    }
    setSampleMode(false);
    setSampleCanvasPinned(false);
    setHasUploadedClip(true);
    if (clipObjectUrlRef.current) {
      URL.revokeObjectURL(clipObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    clipObjectUrlRef.current = url;
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = null;
    video.src = url;
    video.load();
    video.onloadedmetadata = () => {
      setStatus("Clip ready. Hit play or analyze to run pose verification.");
    };
  }

  const movementLabel =
    FORM_MOVEMENTS.find((item) => item.id === movement)?.label ?? exercise;

  return (
    <article className="mt-4 rounded-[24px] border border-white/10 bg-[#12151C] p-4">
      <MotionHeader movementLabel={movementLabel} exercise={exercise} />

      <h3 className="font-[family-name:var(--font-bebas)] text-2xl tracking-wide text-[#f4f7fb]">
        Verify set video
      </h3>
      <p className="mt-1 text-sm leading-relaxed text-[#93a0b5]">{status}</p>

      <div
        className={`mt-4 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors ${
          dragOver ? "border-[#C8F135] bg-[#C8F135]/5" : "border-white/15 bg-black/20"
        }`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const file = event.dataTransfer.files[0];
          if (file) void onPickFile(file);
        }}
      >
        <p className="text-sm text-[#c5d0e0]">Drag a workout clip here</p>
        <p className="mt-1 text-xs text-[#93a0b5]">MP4 · WebM · MOV · up to 50 MB</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-[#C8F135] px-4 text-xs font-bold text-[#090c12]">
            Choose from library
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void onPickFile(file);
              }}
            />
          </label>
          <button
            type="button"
            disabled={analyzing}
            onClick={startSampleClip}
            className="min-h-[44px] rounded-full border border-[#C8F135]/40 px-4 text-xs font-semibold text-[#C8F135] disabled:opacity-50"
          >
            Try sample clip
          </button>
        </div>
      </div>

      {uploadError ? (
        <p className="mt-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {uploadError}
        </p>
      ) : null}

      <div className="relative mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black">
        <video
          ref={videoRef}
          className={`mx-auto max-h-[240px] w-full object-contain ${
            hasUploadedClip && !sampleMode && !sampleCanvasPinned ? "" : "hidden"
          }`}
          playsInline
          muted
          controls={hasUploadedClip && !analyzing}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <canvas
          ref={canvasRef}
          width={640}
          height={400}
          className={`mx-auto w-full max-w-full object-contain ${
            sampleMode || analyzing || sampleCanvasPinned ? "" : "absolute inset-0 opacity-0"
          }`}
          style={{ minHeight: sampleMode || analyzing || sampleCanvasPinned ? 220 : 0 }}
        />
        {analyzing ? (
          <span className="absolute right-3 top-3 rounded-full bg-[#C8F135]/90 px-2 py-0.5 text-[10px] font-bold uppercase text-[#090c12]">
            Analyzing
          </span>
        ) : null}
      </div>

      {sampleCanvasPinned && result && !analyzing ? (
        <button
          type="button"
          onClick={startSampleClip}
          className="mt-2 min-h-[44px] w-full rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-[#F4F6F8] sm:w-auto"
        >
          Replay sample
        </button>
      ) : null}

      <MotionHud
        reps={reps}
        analyzeProgress={analyzeProgress}
        playing={playing}
        result={result}
        analyzing={analyzing}
      />

      <MotionActions
        analyzing={analyzing}
        hasUploadedClip={hasUploadedClip}
        sampleMode={sampleMode}
        onAnalyze={() => void runVideoAnalysis()}
      />

      {result ? (
        <div className="mt-4 rounded-2xl border border-[#C8F135]/30 bg-[#C8F135]/8 p-4">
          <div className="flex flex-wrap items-center gap-2">
            {result.isVerified ? <VerifiedSetPill formScore={result.avgFormScore} /> : null}
            <p className="text-sm font-semibold tabular-nums text-[#f4f7fb]">
              {result.isVerified ? "Verified" : "Not verified"} · {result.reps}{" "}
              {movement === "plank" ? "hold reps" : movementLabel} · {result.avgFormScore}% form
              {result.isVerified ? " · +50% XP" : ""}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || !result.isVerified}
              onClick={() => onLogVerified(result)}
              className="min-h-[44px] rounded-full bg-[#C8F135] px-4 text-xs font-bold text-[#090c12] disabled:opacity-50"
            >
              Log verified set
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onCoachBreakdown(result)}
              className="min-h-[44px] rounded-full border border-white/20 px-4 text-xs font-semibold text-[#e2e8f0] disabled:opacity-50"
            >
              Get coach breakdown
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}

function MotionHeader({
  movementLabel,
  exercise,
}: {
  movementLabel: string;
  exercise: string;
}) {
  return (
    <p className="text-xs uppercase tracking-[0.22em] text-[#C8F135]">
      Proof of rep · {movementLabel} · {exercise}
    </p>
  );
}

function MotionHud({
  reps,
  analyzeProgress,
  playing,
  result,
  analyzing,
}: {
  reps: RepSnapshot;
  analyzeProgress: number;
  playing: boolean;
  result: VideoVerifyResult | null;
  analyzing: boolean;
}) {
  const doneTile = Boolean(result && !analyzing);
  const thirdLabel = playing ? "Live" : doneTile ? "Done" : "Idle";
  const thirdMetric = doneTile ? 100 : Math.round(analyzeProgress * 100);

  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      <div className="rounded-xl bg-white/5 px-2 py-2 text-center">
        <p className="text-[10px] uppercase tracking-wide text-[#93a0b5]">Reps</p>
        <p className="text-xl font-semibold tabular-nums">{reps.reps}</p>
      </div>
      <div className="rounded-xl bg-white/5 px-2 py-2 text-center">
        <p className="text-[10px] uppercase tracking-wide text-[#93a0b5]">Form</p>
        <p className="text-xl font-semibold tabular-nums">
          {reps.formScore == null ? "—" : `${reps.formScore}%`}
        </p>
      </div>
      <div className="rounded-xl bg-white/5 px-2 py-2 text-center">
        <p className="text-[10px] uppercase tracking-wide text-[#93a0b5]">{thirdLabel}</p>
        <p className="text-sm font-semibold tabular-nums">{thirdMetric}%</p>
      </div>
      <div className="col-span-3 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-[#C8F135] transition-[width]"
          style={{ width: `${Math.round(analyzeProgress * 100)}%` }}
        />
      </div>
    </div>
  );
}

function MotionActions({
  analyzing,
  hasUploadedClip,
  sampleMode,
  onAnalyze,
}: {
  analyzing: boolean;
  hasUploadedClip: boolean;
  sampleMode: boolean;
  onAnalyze: () => void;
}) {
  if (sampleMode || !hasUploadedClip) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        disabled={analyzing}
        onClick={onAnalyze}
        className="min-h-[44px] rounded-full bg-white px-4 text-xs font-bold text-[#090c12] disabled:opacity-50"
      >
        {analyzing ? "Scanning clip…" : "Analyze uploaded clip"}
      </button>
    </div>
  );
}
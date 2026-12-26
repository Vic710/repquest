"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  DEMO_POSES,
  FORM_MOVEMENTS,
  analyzeForm,
  type FormMovementId,
  type FormReport,
  type Landmark,
} from "@/lib/pose";
import {
  HysteresisRepCounter,
  bodyLineScore,
  configForExercise,
  type RepSnapshot,
} from "@/lib/rep-counter";

const WASM_ROOT = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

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

interface FormCheckerProps {
  busy: boolean;
  critique: string | null;
  critiqueLoading: boolean;
  audioReady: boolean;
  playing: boolean;
  error: string | null;
  onAnalyze: (
    telemetry: string,
    details: { formScore: number; reps: number; phase: string; exercise: string },
  ) => void;
  onLogSet: (reps: number, exercise: string, formScore: number) => void;
  onReplay: () => void;
}

export function FormChecker({
  busy,
  critique,
  critiqueLoading,
  audioReady,
  playing,
  error,
  onAnalyze,
  onLogSet,
  onReplay,
}: FormCheckerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const landmarkerRef = useRef<{
    detect: (source: HTMLVideoElement | HTMLImageElement | ImageBitmap) => {
      landmarks: Landmark[][];
    };
    close: () => void;
  } | null>(null);
  const [status, setStatus] = useState("Load a demo pose, webcam, or upload.");
  const [report, setReport] = useState<FormReport | null>(null);
  const [movement, setMovement] = useState<FormMovementId>("pull-up");
  const exercise = FORM_MOVEMENTS.find((item) => item.id === movement)?.exercise ?? "Pull-Up";
  const counterRef = useRef(new HysteresisRepCounter(configForExercise("Pull-Up")));
  const [reps, setReps] = useState<RepSnapshot>({
    phase: "TOP",
    reps: 0,
    angle: null,
    formScore: 100,
  });
  const [live, setLive] = useState(false);
  const [holdSeconds, setHoldSeconds] = useState(0);
  const [holding, setHolding] = useState(false);
  const tickRef = useRef(0);
  const movementDemos = useMemo(
    () => DEMO_POSES.filter((pose) => pose.movement === movement),
    [movement],
  );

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
          setStatus("PoseLandmarker ready. Try an instant demo pose.");
        }
      } catch {
        if (!cancelled) {
          setStatus("MediaPipe could not load. Demo poses still run the form pipeline.");
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
      landmarkerRef.current?.close();
    };
  }, []);

  function selectMovement(next: FormMovementId) {
    const nextExercise = FORM_MOVEMENTS.find((item) => item.id === next)?.exercise ?? "Pull-Up";
    setMovement(next);
    counterRef.current = new HysteresisRepCounter(configForExercise(nextExercise));
    setReps({ phase: "TOP", reps: 0, angle: null, formScore: 100 });
    setHoldSeconds(0);
    setHolding(false);
    setReport(null);
    setStatus(`${nextExercise} selected. Load a demo pose or start the camera.`);
  }

  function draw(landmarks: Landmark[], nextExercise: string) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0b1018";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#b8ff2c";
    ctx.lineWidth = 3;
    for (const [a, b] of CONNECTIONS) {
      const start = landmarks[a];
      const end = landmarks[b];
      if (!start || !end) continue;
      ctx.beginPath();
      ctx.moveTo(start.x * canvas.width, start.y * canvas.height);
      ctx.lineTo(end.x * canvas.width, end.y * canvas.height);
      ctx.stroke();
    }
    ctx.fillStyle = "#34d399";
    for (const landmark of landmarks) {
      ctx.beginPath();
      ctx.arc(landmark.x * canvas.width, landmark.y * canvas.height, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const nextReport = analyzeForm(landmarks, nextExercise);
    setReport(nextReport);
    const line = bodyLineScore(
      landmarks[11]?.y ?? 0.3,
      landmarks[23]?.y ?? 0.5,
      landmarks[27]?.y ?? 0.8,
    );
    const lower = nextExercise.toLowerCase();
    const angle = lower.includes("squat")
      ? nextReport.angles.knee
      : nextReport.angles.elbow;
    tickRef.current += 180;
    setReps(counterRef.current.step(angle, tickRef.current, Math.round((line + 100) / 2)));
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "14px sans-serif";
    ctx.fillText(`Elbow ${nextReport.angles.elbow}°`, 16, 24);
    ctx.fillText(`Shoulder ${nextReport.angles.shoulder}°`, 16, 44);
    ctx.fillText(`Hip ${nextReport.angles.hip}°`, 16, 64);
    ctx.fillText(`Knee ${nextReport.angles.knee}°`, 16, 84);
  }

  async function startWebcam() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setLive(true);
        setStatus("Webcam live. Reps count automatically from pose angles.");
      }
    } catch {
      setStatus("Camera permission is needed for live form checks.");
    }
  }

  function captureVideo() {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker) {
      setStatus("Start the webcam and wait for PoseLandmarker.");
      return;
    }
    const result = landmarker.detect(video);
    const landmarks = result.landmarks[0];
    if (!landmarks) {
      setStatus("No pose found in the webcam frame.");
      return;
    }
    draw(landmarks, exercise);
  }

  useEffect(() => {
    if (!live) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      if (!video || !landmarker) return;
      const landmarks = landmarker.detect(video).landmarks[0];
      if (landmarks) draw(landmarks, exercise);
    }, 180);
    return () => window.clearInterval(timer);
  }, [live, exercise]);

  useEffect(() => {
    if (!holding || movement !== "plank") return;
    const timer = window.setInterval(() => {
      setHoldSeconds((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [holding, movement]);

  async function onUpload(file: File) {
    const url = URL.createObjectURL(file);
    if (file.type.startsWith("video/")) {
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = null;
      video.src = url;
      await video.play();
      setStatus("Video loaded. Capture a frame to score the pose.");
      return;
    }
    const image = new Image();
    image.src = url;
    await image.decode();
    const landmarker = landmarkerRef.current;
    if (!landmarker) {
      setStatus("PoseLandmarker is still loading.");
      return;
    }
    const landmarks = landmarker.detect(image).landmarks[0];
    if (!landmarks) {
      setStatus("No pose found in that image.");
      return;
    }
    draw(landmarks, exercise);
  }

  const loggedAmount = movement === "plank" ? Math.max(holdSeconds, reps.reps) : reps.reps;

  return (
    <section className="rq-card overflow-x-hidden rounded-[28px] p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">AI Form Checker</p>
          <h2 className="font-[family-name:var(--font-bebas)] text-3xl">MediaPipe pose + spoken correction</h2>
        </div>
        <p className="max-w-md text-sm text-[#93a0b5]">{status}</p>
      </div>

      <div className="rq-pill-scroll mb-2">
        {FORM_MOVEMENTS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => selectMovement(item.id)}
            className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
              movement === item.id
                ? "bg-[#b8ff2c] text-[#090c12]"
                : "border border-white/15 bg-white/5 text-[#eaffb0]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="rq-pill-scroll mb-3">
        {movementDemos.map((pose) => (
          <button
            key={pose.id}
            type="button"
            onClick={() => {
              counterRef.current = new HysteresisRepCounter(configForExercise(pose.exercise));
              draw(pose.landmarks, pose.exercise);
              setReps((current) => ({ ...current, reps: Math.max(current.reps, 1) }));
              if (pose.movement === "plank") {
                setHolding(true);
              }
              setStatus(`${pose.label} loaded from the instant demo set.`);
            }}
            className="min-h-[44px] shrink-0 rounded-full border border-[#b8ff2c]/25 bg-[#b8ff2c]/10 px-3 py-2 text-xs text-[#eaffb0]"
          >
            {pose.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-black">
          <video ref={videoRef} className="hidden" playsInline muted />
          <canvas ref={canvasRef} width={640} height={420} className="mx-auto h-[280px] w-full object-contain md:h-[380px]" />
        </div>
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void startWebcam()} className="min-h-[44px] rounded-full bg-[#b8ff2c] px-3 py-2 text-xs font-bold text-[#090c12]">
              Live Webcam
            </button>
            <button type="button" onClick={captureVideo} className="min-h-[44px] rounded-full border border-white/15 px-3 py-2 text-xs">
              Capture frame
            </button>
            <label className="inline-flex min-h-[44px] items-center rounded-full border border-white/15 px-3 py-2 text-xs">
              Upload video/image
              <input
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void onUpload(file);
                }}
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="rounded-2xl bg-white/5 px-2 py-3">
              <p className="text-[#93a0b5]">{movement === "plank" ? "Hold" : "Reps"}</p>
              <p className="text-2xl font-semibold">{movement === "plank" ? `${holdSeconds}s` : reps.reps}</p>
            </div>
            <div className="rounded-2xl bg-white/5 px-2 py-3">
              <p className="text-[#93a0b5]">Form</p>
              <p className="text-2xl font-semibold">{reps.formScore}</p>
            </div>
            <div className="rounded-2xl bg-white/5 px-2 py-3">
              <p className="text-[#93a0b5]">Phase</p>
              <p className="text-sm font-semibold">{movement === "plank" ? (holding ? "HOLD" : "READY") : reps.phase}</p>
            </div>
          </div>
          {movement === "plank" ? (
            <button
              type="button"
              onClick={() => setHolding((value) => !value)}
              className="min-h-[44px] w-full rounded-2xl border border-[#b8ff2c]/40 px-4 py-2 text-sm font-semibold text-[#b8ff2c]"
            >
              {holding ? "Pause plank hold" : "Start plank hold"}
            </button>
          ) : null}
          {critiqueLoading ? (
            <div className="rounded-2xl border border-[#b8ff2c]/30 bg-[#b8ff2c]/10 px-4 py-2 text-sm text-[#eaffb0]">
              Sarvam 105B is writing the form critique…
            </div>
          ) : null}
          {error ? (
            <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          ) : null}
          {critique ? (
            <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm leading-6 text-emerald-50">
              <p className="mb-1 text-xs uppercase tracking-wider text-emerald-200">Sarvam form critique</p>
              <p>{critique}</p>
            </div>
          ) : null}
          {audioReady ? (
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/30 px-4 py-2">
              <div>
                <p className="text-sm font-semibold">Spoken by Sarvam Bulbul</p>
                <p className="text-xs text-[#93a0b5]">{playing ? "Playing form correction" : "Ready to replay"}</p>
              </div>
              <button
                type="button"
                onClick={onReplay}
                className="min-h-[44px] rounded-full border border-[#b8ff2c]/40 px-3 py-1 text-xs font-semibold text-[#b8ff2c]"
              >
                Replay
              </button>
            </div>
          ) : null}
          {report ? (
            <div className="rounded-2xl bg-white/5 p-3 text-sm leading-6">
              <p className="font-semibold text-[#b8ff2c]">Measured telemetry</p>
              <p>{report.summary}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAnalyze(report.summary, {
                    formScore: reps.formScore,
                    reps: loggedAmount,
                    phase: movement === "plank" ? "HOLD" : reps.phase,
                    exercise,
                  })
                }
                className="mt-2 min-h-[44px] rounded-2xl bg-white px-4 py-2 text-sm font-bold text-[#090c12] disabled:opacity-50"
              >
                Speak form correction
              </button>
              <button
                type="button"
                disabled={busy || loggedAmount < 1}
                onClick={() => onLogSet(loggedAmount, exercise, reps.formScore)}
                className="mt-2 min-h-[44px] w-full rounded-2xl bg-[#b8ff2c] px-4 py-2 text-sm font-bold text-[#090c12] disabled:opacity-50"
              >
                Auto-Log Set to Quest
              </button>
            </div>
          ) : (
            <p className="text-sm text-[#93a0b5]">Pick a demo pose to draw the skeleton and joint angles.</p>
          )}
        </div>
      </div>
    </section>
  );
}

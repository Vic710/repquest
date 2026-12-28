"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DEMO_POSES,
  FORM_MOVEMENTS,
  analyzeForm,
  type FormMovementId,
  type FormReport,
  type Landmark,
} from "@/lib/pose";
import {
  demoRepWave,
  faultCueForMovement,
  DEMO_REP_PERIOD_MS,
  landmarksForDemo,
  primaryAngleForExercise,
} from "@/lib/demoPose";
import {
  HysteresisRepCounter,
  bodyLineScore,
  configForExercise,
  type RepSnapshot,
} from "@/lib/rep-counter";
import {
  VoiceCueThrottler,
  fetchBulbulAudio,
  playAudioUrl,
} from "@/lib/voiceCueThrottler";
import {
  VideoVerifyPanel,
  type VideoVerifyResult,
} from "@/components/VideoVerifyPanel";
import { commitAppScreen } from "@/lib/rqBackNav";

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

function phasePillLabel(movement: FormMovementId, holding: boolean, repPhase: RepSnapshot["phase"]): string {
  if (movement === "plank") return holding ? "HOLD" : "READY";
  if (repPhase === "BOTTOM" || repPhase === "ECCENTRIC") return "DOWN";
  if (repPhase === "CONCENTRIC") return "UP";
  return "UP";
}

function hasRealFault(faults: string[]): boolean {
  return faults.some((line) => !/No major fault/i.test(line));
}

const REP_CELEBRATION_HOLD_MS = 1200;
const CLEAN_PHASE_LIVE_CUE = "Controlled descent — keep tension.";

/** Maps analyzer fault copy to on-screen live coaching cues (unit-tested). */
export function liveFaultCueText(movement: FormMovementId, faultText: string): string {
  if (movement === "pull-up" && /incomplete pull|chin not over/i.test(faultText)) {
    return "Pull higher — drive your chin over the bar!";
  }
  return faultCueForMovement(movement, faultText);
}

interface FormCheckerProps {
  busy: boolean;
  critique: string | null;
  critiqueLoading: boolean;
  audioReady: boolean;
  playing: boolean;
  error: string | null;
  initialMovement?: FormMovementId;
  initialPanelMode?: "live" | "verify";
  onAnalyze: (
    telemetry: string,
    details: { formScore: number; reps: number; phase: string; exercise: string },
  ) => void;
  onLogSet: (reps: number, exercise: string, formScore: number) => void;
  onLogVerifiedSet?: (result: VideoVerifyResult) => void;
  onVerifiedCoach?: (result: VideoVerifyResult) => void;
  onReplay: () => void;
  tabActive?: boolean;
}

export function FormChecker({
  busy,
  critique,
  critiqueLoading,
  audioReady,
  playing,
  error,
  tabActive = true,
  initialMovement,
  initialPanelMode,
  onAnalyze,
  onLogSet,
  onLogVerifiedSet,
  onVerifiedCoach,
  onReplay,
}: FormCheckerProps) {
  const [panelMode, setPanelMode] = useState<"live" | "verify">("live");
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
  const [movement, setMovement] = useState<FormMovementId>(initialMovement ?? "pull-up");
  const exercise = FORM_MOVEMENTS.find((item) => item.id === movement)?.exercise ?? "Pull-Up";

  const switchPanelMode = useCallback(
    (mode: "live" | "verify") => {
      if (mode === panelMode) return;
      setPanelMode(mode);
      commitAppScreen({
        rqTab: "form",
        rqFormPanel: mode,
        rqFormMovement: movement,
      });
    },
    [movement, panelMode],
  );
  const counterRef = useRef(new HysteresisRepCounter(configForExercise("Pull-Up")));
  const [reps, setReps] = useState<RepSnapshot>({
    phase: "TOP",
    reps: 0,
    angle: null,
    formScore: null,
  });
  const [live, setLive] = useState(false);
  const [liveDemo, setLiveDemo] = useState(false);
  const [simulateFault, setSimulateFault] = useState(false);
  const [liveVoice, setLiveVoice] = useState(false);
  const [liveCue, setLiveCue] = useState<string | null>(null);
  const [holdSeconds, setHoldSeconds] = useState(0);
  const [holding, setHolding] = useState(false);
  const tickRef = useRef(0);
  const demoStartRef = useRef(0);
  const prevRepsRef = useRef(0);
  const lastLiveCueKindRef = useRef<"fault" | "rep" | "clean" | null>(null);
  const lastRepCelebrationAtRef = useRef(0);
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceThrottlerRef = useRef(new VoiceCueThrottler());
  const uploadObjectUrlRef = useRef<string | null>(null);
  const drawUiRef = useRef({
    reps: 0,
    phase: "TOP" as RepSnapshot["phase"],
    formScore: -1,
    faultSig: "",
  });
  const movementDemos = useMemo(
    () => DEMO_POSES.filter((pose) => pose.movement === movement),
    [movement],
  );

  useEffect(() => {
    if (!initialMovement) return;
    const nextExercise = FORM_MOVEMENTS.find((item) => item.id === initialMovement)?.exercise ?? "Pull-Up";
    setMovement(initialMovement);
    counterRef.current = new HysteresisRepCounter(configForExercise(nextExercise));
    setReps({ phase: "TOP", reps: 0, angle: null, formScore: null });
    setHoldSeconds(0);
    setHolding(false);
    setReport(null);
  }, [initialMovement]);

  useEffect(() => {
    if (!initialPanelMode) return;
    setPanelMode(initialPanelMode);
  }, [initialPanelMode]);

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
          setStatus("Body tracking ready. Try Live Demo or start the camera.");
        } else {
          landmarker.close();
        }
      } catch {
        if (!cancelled) {
          setStatus("Camera tracking could not load. Live Demo still runs the full form pipeline.");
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
      stopStreams();
      if (uploadObjectUrlRef.current) {
        URL.revokeObjectURL(uploadObjectUrlRef.current);
        uploadObjectUrlRef.current = null;
      }
    };
  }, []);

  const speakLiveCue = useCallback(
    async (text: string) => {
      setLiveCue(text);
      const pack = await fetchBulbulAudio(text);
      if (!pack) return;
      try {
        await playAudioUrl(pack.url, voiceAudioRef);
      } finally {
        pack.revoke();
      }
    },
    [],
  );

  useEffect(() => {
    voiceThrottlerRef.current = new VoiceCueThrottler({
      speak: speakLiveCue,
    });
  }, [speakLiveCue]);

  const updateLiveCoaching = useCallback(
    (snap: RepSnapshot, nextReport: FormReport) => {
      if (!live && !liveDemo) return;
      const throttler = voiceThrottlerRef.current;
      if (snap.reps > prevRepsRef.current) {
        prevRepsRef.current = snap.reps;
        const text = `Good rep, ${snap.reps}!`;
        lastLiveCueKindRef.current = "rep";
        lastRepCelebrationAtRef.current = performance.now();
        setLiveCue(text);
        if (liveVoice) void throttler.trySpeak(text);
        return;
      }
      if (hasRealFault(nextReport.faults)) {
        const text = liveFaultCueText(movement, nextReport.faults[0] ?? "");
        lastLiveCueKindRef.current = "fault";
        setLiveCue(text);
        if (liveVoice) void throttler.trySpeak(text);
        return;
      }
      const celebratingRep =
        lastLiveCueKindRef.current === "rep" &&
        performance.now() - lastRepCelebrationAtRef.current < REP_CELEBRATION_HOLD_MS;
      if (celebratingRep) return;
      if (lastLiveCueKindRef.current === "fault") {
        lastLiveCueKindRef.current = "clean";
        setLiveCue(CLEAN_PHASE_LIVE_CUE);
      }
    },
    [liveVoice, live, liveDemo, movement],
  );

  const sessionActive = live || liveDemo;
  const liveCueDisplay = liveCue
    ? liveVoice
      ? liveCue
      : `${liveCue} (voice muted)`
    : sessionActive
      ? liveVoice
        ? "Listening for reps & form faults…"
        : "Live coaching text — turn on Live Voice Cues for spoken feedback."
      : "Start Live Demo or camera for real-time coaching cues.";

  function stopStreams() {
    const video = videoRef.current;
    const stream = video?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((track) => track.stop());
    if (video) video.srcObject = null;
    setLive(false);
  }

  function selectMovement(next: FormMovementId) {
    const nextExercise = FORM_MOVEMENTS.find((item) => item.id === next)?.exercise ?? "Pull-Up";
    setMovement(next);
    counterRef.current = new HysteresisRepCounter(configForExercise(nextExercise));
    setReps({ phase: "TOP", reps: 0, angle: null, formScore: null });
    prevRepsRef.current = 0;
    setHoldSeconds(0);
    setHolding(false);
    setReport(null);
    setStatus(`${nextExercise} selected. Try Live Demo or start the camera.`);
  }

  function draw(landmarks: Landmark[], nextExercise: string, faultTint = false) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#191918";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = faultTint ? "#f59e0b" : "#ea580c";
    ctx.lineWidth = faultTint ? 4 : 3;
    for (const [a, b] of CONNECTIONS) {
      const start = landmarks[a];
      const end = landmarks[b];
      if (!start || !end) continue;
      ctx.beginPath();
      ctx.moveTo(start.x * canvas.width, start.y * canvas.height);
      ctx.lineTo(end.x * canvas.width, end.y * canvas.height);
      ctx.stroke();
    }
    ctx.fillStyle = faultTint ? "#f87171" : "#34d399";
    for (const landmark of landmarks) {
      ctx.beginPath();
      ctx.arc(landmark.x * canvas.width, landmark.y * canvas.height, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const nextReport = analyzeForm(landmarks, nextExercise);
    const faultActive = hasRealFault(nextReport.faults);
    const line = bodyLineScore(
      landmarks[11]?.y ?? 0.3,
      landmarks[23]?.y ?? 0.5,
      landmarks[27]?.y ?? 0.8,
    );
    const angle = primaryAngleForExercise(movement, landmarks, nextExercise);
    tickRef.current += 33;
    const snap = counterRef.current.step(angle, tickRef.current, Math.round((line + 100) / 2));
    const faultSig = nextReport.faults.join("|");
    const prev = drawUiRef.current;
    if (
      snap.reps !== prev.reps ||
      snap.phase !== prev.phase ||
      Math.round(snap.formScore ?? 100) !== prev.formScore ||
      faultSig !== prev.faultSig
    ) {
      drawUiRef.current = {
        reps: snap.reps,
        phase: snap.phase,
        formScore: Math.round(snap.formScore ?? 100),
        faultSig,
      };
      setReport(nextReport);
      setReps(snap);
      updateLiveCoaching(snap, nextReport);
    }
    const angleColor = faultActive ? "#fbbf24" : "#f5f4f0";
    ctx.fillStyle = angleColor;
    ctx.font = "14px sans-serif";
    ctx.fillText(`Elbow ${nextReport.angles.elbow}°`, 16, 24);
    ctx.fillText(`Shoulder ${nextReport.angles.shoulder}°`, 16, 44);
    ctx.fillText(`Hip ${nextReport.angles.hip}°`, 16, 64);
    ctx.fillText(`Knee ${nextReport.angles.knee}°`, 16, 84);
    if (faultActive) {
      ctx.fillStyle = "#fca5a5";
      ctx.fillText("Form warning", 16, 104);
    }
  }

  function toggleLiveDemo() {
    if (liveDemo) {
      setLiveDemo(false);
      voiceThrottlerRef.current.stop();
      voiceAudioRef.current?.pause();
      setStatus("Live demo stopped.");
      return;
    }
    stopStreams();
    demoStartRef.current = performance.now();
    counterRef.current = new HysteresisRepCounter(configForExercise(exercise));
    prevRepsRef.current = 0;
    setReps({ phase: "TOP", reps: 0, angle: null, formScore: null });
    if (movement === "plank") {
      setHolding(true);
      setHoldSeconds(0);
    }
    setLiveDemo(true);
    setLiveVoice(true);
    voiceThrottlerRef.current.reset();
    setLiveCue(null);
    setStatus("Demo mode — live pose tracking & rep counter");
  }

  async function startWebcam() {
    setLiveDemo(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        setLive(true);
        voiceThrottlerRef.current.reset();
        setLiveCue(null);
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
      setStatus("Start the webcam and wait for body tracking to load.");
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
    }, 33);
    return () => window.clearInterval(timer);
  }, [live, exercise, movement, liveVoice, updateLiveCoaching]);

  useEffect(() => {
    if (!liveDemo) return;
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - demoStartRef.current;
      const wave = demoRepWave(elapsed, movement === "plank" ? 3200 : DEMO_REP_PERIOD_MS);
      const landmarks = landmarksForDemo(movement, wave, simulateFault);
      draw(landmarks, exercise, simulateFault && hasRealFault(analyzeForm(landmarks, exercise).faults));
    }, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [liveDemo, movement, exercise, simulateFault, updateLiveCoaching]);

  useEffect(() => {
    if (!holding || movement !== "plank" || (!liveDemo && !live)) return;
    const timer = window.setInterval(() => {
      setHoldSeconds((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [holding, movement, liveDemo, live]);

  useEffect(() => {
    if (liveVoice) {
      voiceThrottlerRef.current.reset();
      return;
    }
    voiceThrottlerRef.current.stop();
    voiceAudioRef.current?.pause();
  }, [liveVoice]);

  useEffect(() => {
    if (tabActive) return;
    setLive(false);
    setLiveDemo(false);
    setLiveVoice(false);
    voiceThrottlerRef.current.stop();
    voiceAudioRef.current?.pause();
    stopStreams();
  }, [tabActive]);

  async function onUpload(file: File) {
    setLiveDemo(false);
    stopStreams();
    if (uploadObjectUrlRef.current) {
      URL.revokeObjectURL(uploadObjectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    uploadObjectUrlRef.current = url;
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
      setStatus("Body tracking is still loading.");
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
  const phaseLabel = phasePillLabel(movement, holding, reps.phase);

  return (
    <section className="rq-card overflow-x-hidden rounded-2xl p-4">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
            Form & verification
          </p>
          <h2 className="font-[family-name:var(--font-bebas)] text-3xl">
            Pose coaching and proof-of-rep video
          </h2>
        </div>
        <p className="max-w-md text-sm text-[#9b9993]">
          {panelMode === "live"
            ? status
            : "Upload a clip — earn the verified badge and +50% XP."}
        </p>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => switchPanelMode("live")}
          className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold ${
            panelMode === "live"
              ? "bg-[#ea580c] text-white"
              : "border border-white/15 bg-white/5 text-[#fdba74]"
          }`}
        >
          Live form check
        </button>
        <button
          type="button"
          onClick={() => switchPanelMode("verify")}
          className={`min-h-[44px] rounded-full px-4 py-2 text-xs font-semibold ${
            panelMode === "verify"
              ? "bg-[#ea580c] text-[#090c12]"
              : "border border-white/15 bg-white/5 text-[#fdba74]"
          }`}
        >
          Verify set video
        </button>
      </div>

      {panelMode === "verify" ? (
        <VideoVerifyPanel
          movement={movement}
          exercise={exercise}
          busy={busy}
          onLogVerified={(result) => onLogVerifiedSet?.(result)}
          onCoachBreakdown={(result) =>
            onVerifiedCoach ? onVerifiedCoach(result) : onLogVerifiedSet?.(result)
          }
        />
      ) : null}

      {panelMode === "live" ? (
        <>
      {(() => {
        const sessionActive = live || liveDemo;
        const liveOptions = (
          <>
            <label className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={simulateFault}
                onChange={(event) => setSimulateFault(event.target.checked)}
                className="h-4 w-4 accent-[#f59e0b]"
              />
              Show form fix
            </label>
            <label className="inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/15 px-3 py-2 text-xs">
              <input
                type="checkbox"
                checked={liveVoice}
                onChange={(event) => {
                  const enabled = event.target.checked;
                  setLiveVoice(enabled);
                  if (enabled) {
                    voiceThrottlerRef.current.reset();
                  }
                }}
                className="h-4 w-4 accent-[#ea580c]"
              />
              Live Voice Cues
            </label>
            <div className="rq-chip-scroll-fade w-full basis-full">
              <div className="rq-pill-scroll max-w-full">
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
                    className="min-h-[44px] shrink-0 rounded-full border border-[#ea580c]/25 bg-[#ea580c]/10 px-3 py-2 text-xs text-[#fdba74]"
                  >
                    {pose.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        );
        return (
          <>
            <div className="rq-chip-scroll-fade mb-3">
              <div className="rq-pill-scroll flex max-w-full flex-nowrap gap-2 overflow-x-auto pr-6">
                {FORM_MOVEMENTS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMovement(item.id)}
                    className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                      movement === item.id
                        ? "bg-[#ea580c] text-white"
                        : "border border-white/15 bg-white/5 text-[#fdba74]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-3 flex max-w-full gap-2">
              <button
                type="button"
                onClick={toggleLiveDemo}
                className={`min-h-[48px] flex-1 rounded-full px-4 py-2 text-sm font-bold ${
                  liveDemo
                    ? "border border-white/15 bg-white/10 text-[#f5f4f0]"
                    : "bg-[#ea580c] text-white"
                }`}
              >
                {liveDemo ? "Stop Live Demo" : "Try Live Demo"}
              </button>
              <button
                type="button"
                onClick={() => void startWebcam()}
                className="min-h-[48px] shrink-0 rounded-full border border-white/15 px-4 py-2 text-sm font-semibold text-[#f5f4f0]"
              >
                Start Camera
              </button>
            </div>

            {sessionActive ? (
              <>
                <div className="mb-3 grid w-full max-w-full grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="min-w-0 rounded-2xl bg-white/5 px-2 py-2 text-center">
                    <p className="truncate text-xs text-[#9b9993]">{movement === "plank" ? "Hold" : "Reps"}</p>
                    <p className="text-xl font-semibold sm:text-2xl">
                      {movement === "plank" ? `${holdSeconds}s` : reps.reps}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-2xl bg-white/5 px-2 py-2 text-center">
                    <p className="truncate text-xs text-[#9b9993]">Form score</p>
                    <p className="text-xl font-semibold sm:text-2xl">
                      {reps.formScore == null ? "—" : `${reps.formScore}%`}
                    </p>
                  </div>
                  <div className="min-w-0 rounded-2xl bg-white/5 px-2 py-2 text-center">
                    <p className="truncate text-xs text-[#9b9993]">Phase</p>
                    <p className="text-sm font-semibold">{phaseLabel}</p>
                  </div>
                  <div className="col-span-2 min-w-0 rounded-2xl border border-white/10 bg-black/40 px-2 py-2 sm:col-span-1">
                    <p className="text-xs text-[#9b9993]">Live cue</p>
                    <p className="line-clamp-3 text-xs leading-snug text-[#fdba74]">{liveCueDisplay}</p>
                  </div>
                </div>
                <div className="mb-3 flex max-w-full flex-wrap gap-2">{liveOptions}</div>
              </>
            ) : (
              <details className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <summary className="min-h-[44px] cursor-pointer list-none py-2 text-sm font-semibold text-[#fdba74] marker:content-none">
                  Options
                </summary>
                <div className="flex flex-wrap gap-2 pb-2">{liveOptions}</div>
              </details>
            )}
          </>
        );
      })()}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div
          className="relative max-w-full overflow-hidden rounded-2xl border border-white/10 bg-black"
          data-no-tab-swipe=""
        >
          <video ref={videoRef} className="hidden" playsInline muted />
          <canvas
            ref={canvasRef}
            width={640}
            height={420}
            className="mx-auto h-[280px] w-full max-w-full object-contain md:h-[380px]"
          />
          {liveDemo ? (
            <span className="absolute left-3 top-3 rounded-xl bg-[#ea580c]/90 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              Demo · live tracking
            </span>
          ) : null}
        </div>
        <div className="min-w-0 space-y-3">
          <div className="flex max-w-full flex-wrap gap-2">
            <button
              type="button"
              onClick={captureVideo}
              className="min-h-[44px] rounded-full border border-white/15 px-3 py-2 text-xs"
            >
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
          {movement === "plank" ? (
            <button
              type="button"
              onClick={() => setHolding((value) => !value)}
              className="min-h-[44px] w-full rounded-2xl border border-[#ea580c]/40 px-4 py-2 text-sm font-semibold text-[#ea580c]"
            >
              {holding ? "Pause plank hold" : "Start plank hold"}
            </button>
          ) : null}
          {critiqueLoading ? (
            <div className="rounded-2xl border border-[#ea580c]/30 bg-[#ea580c]/10 px-4 py-2 text-sm text-[#fdba74]">
              Coach is writing your form critique…
            </div>
          ) : null}
          {error ? (
            <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
              {error}
            </p>
          ) : null}
          {critique ? (
            <div className="rounded-2xl border border-[#ea580c]/20 bg-[var(--accent-soft)] px-4 py-2 text-sm leading-6 text-[#f5f4f0]">
              <p className="mb-1 text-xs uppercase tracking-wider text-[#ea580c]">Sarvam form critique</p>
              <p>{critique}</p>
            </div>
          ) : null}
          {audioReady ? (
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/30 px-4 py-2">
              <div>
                <p className="text-sm font-semibold">Spoken coach cue</p>
                <p className="text-xs text-[#9b9993]">{playing ? "Playing form correction" : "Ready to replay"}</p>
              </div>
              <button
                type="button"
                onClick={onReplay}
                className="min-h-[44px] rounded-full border border-[#ea580c]/40 px-3 py-1 text-xs font-semibold text-[#ea580c]"
              >
                Replay
              </button>
            </div>
          ) : null}
          {report ? (
            <div className="rounded-2xl bg-white/5 p-3 text-sm leading-6">
              <p className="font-semibold text-[#ea580c]">Measured telemetry</p>
              <p>{report.summary}</p>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onAnalyze(report.summary, {
                    formScore: reps.formScore ?? 0,
                    reps: loggedAmount,
                    phase: movement === "plank" ? "HOLD" : reps.phase,
                    exercise,
                  })
                }
                className="mt-2 min-h-[44px] rounded-2xl bg-white px-4 py-2 text-sm font-bold text-[#111110] disabled:opacity-50"
              >
                Speak form correction
              </button>
              <button
                type="button"
                disabled={busy || loggedAmount < 1}
                onClick={() => onLogSet(loggedAmount, exercise, reps.formScore ?? 0)}
                className="mt-2 min-h-[44px] w-full rounded-2xl bg-[#ea580c] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                Auto-Log Set to Quest
              </button>
            </div>
          ) : (
            <p className="text-sm text-[#9b9993]">
              Tap <strong className="font-semibold text-[#fdba74]">Try Live Demo</strong> — no camera needed.
            </p>
          )}
        </div>
      </div>
        </>
      ) : null}
    </section>
  );
}
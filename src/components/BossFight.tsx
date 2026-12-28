"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  analyzeForm,
  FORM_MOVEMENTS,
  type FormMovementId,
  type Landmark,
} from "@/lib/pose";
import {
  landmarksForDemo,
  primaryAngleForExercise,
  demoRepWave,
  DEMO_REP_PERIOD_MS,
} from "@/lib/demoPose";
import {
  HysteresisRepCounter,
  bodyLineScore,
  configForExercise,
  type RepSnapshot,
} from "@/lib/rep-counter";
import { triggerHaptic } from "@/lib/haptics";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import { OverlayBackButton } from "@/components/OverlayChrome";
import {
  VoiceCueThrottler,
  fetchBulbulAudio,
  playAudioUrl,
} from "@/lib/voiceCueThrottler";
import {
  applyBossRepVerdict,
  beginBossFight,
  bossHpFromTarget,
  configForBoss,
  createBossFight,
  getBossDemoSequence,
  judgeRepFromMetrics,
  noRepCueForMetrics,
  refereeCue,
  victoryLine,
  BOSS_VICTORY_BONUS_XP,
  type BossFightState,
  type BossRepVerdict,
} from "@/lib/bossFight";
import type { LanguageCode } from "@/lib/types";
import type { AthleteSnapshot } from "@/lib/athlete-state";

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

export interface BossFightLaunch {
  bossName: string;
  exerciseId: string;
  exerciseName: string;
  formMovementId: FormMovementId;
  targetReps: number;
}

export function BossFight({
  launch,
  languageCode,
  onClose,
  onPersistedLog,
  onBossVictory,
}: {
  launch: BossFightLaunch;
  languageCode: LanguageCode;
  onClose: () => void;
  onBossVictory?: () => void;
  onPersistedLog?: (payload: {
    log: {
      id: string;
      exerciseName: string;
      reps: number;
      holdSeconds: number | null;
      xpEarned: number;
    };
    celebrations?: string[];
    state: AthleteSnapshot;
  }) => void;
}) {
  useOverlayBackNav(true, onClose, `boss-fight-${launch.exerciseId}`);
  const movement = launch.formMovementId;
  const exercise =
    FORM_MOVEMENTS.find((item) => item.id === movement)?.exercise ?? launch.exerciseName;

  const [boss, setBoss] = useState<BossFightState>(() =>
    createBossFight({
      bossName: launch.bossName,
      exerciseId: launch.exerciseId,
      exerciseName: launch.exerciseName,
      formMovementId: movement,
      maxHp: bossHpFromTarget(launch.targetReps),
    }),
  );
  const [mode, setMode] = useState<"demo" | "camera">("demo");
  const [flash, setFlash] = useState<"clean" | "no_rep" | null>(null);
  const victoryLoggedRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const landmarkerRef = useRef<{
    detect: (source: HTMLVideoElement | HTMLImageElement | ImageBitmap) => {
      landmarks: Landmark[][];
    };
    close: () => void;
  } | null>(null);
  const counterRef = useRef(new HysteresisRepCounter(configForExercise(exercise)));
  const prevRepsRef = useRef(0);
  const minAngleRef = useRef(180);
  const formScoresRef = useRef<number[]>([]);
  const tickRef = useRef(0);
  const demoStartRef = useRef(0);
  const demoFiredRef = useRef(new Set<number>());
  const voiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceThrottlerRef = useRef(new VoiceCueThrottler());

  const demoSteps = useMemo(
    () => getBossDemoSequence(movement, boss.maxHp),
    [movement, boss.maxHp],
  );

  const speakLine = useCallback(async (text: string) => {
    const pack = await fetchBulbulAudio(text, fetch, languageCode);
    if (!pack) return;
    try {
      await playAudioUrl(pack.url, voiceAudioRef);
    } finally {
      pack.revoke();
    }
  }, [languageCode]);

  useEffect(() => {
    voiceThrottlerRef.current = new VoiceCueThrottler({ speak: speakLine, cooldownMs: 3200 });
  }, [speakLine]);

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
        /* demo mode still works */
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
      const video = videoRef.current;
      const stream = video?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
  }, []);

  function triggerFlash(kind: "clean" | "no_rep") {
    setFlash(kind);
    if (kind !== "no_rep") triggerHaptic("log");
    window.setTimeout(() => setFlash(null), kind === "no_rep" ? 700 : 420);
  }

  const registerVerdict = useCallback(
    (verdict: BossRepVerdict, cue: string) => {
      setBoss((current) => {
        const next = applyBossRepVerdict(current, verdict, cue);
        if (verdict === "clean") triggerFlash("clean");
        if (verdict === "no_rep") {
          triggerFlash("no_rep");
          void voiceThrottlerRef.current.trySpeak(cue);
        }
        if (next.status === "victory") {
          void voiceThrottlerRef.current.trySpeak(victoryLine(languageCode, next.bossName));
        }
        return next;
      });
    },
    [languageCode],
  );

  function drawPose(landmarks: Landmark[], fault = false) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#111110";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = fault ? "#f59e0b" : "#ea580c";
    ctx.lineWidth = fault ? 4 : 3;
    for (const [a, b] of CONNECTIONS) {
      const start = landmarks[a];
      const end = landmarks[b];
      if (!start || !end) continue;
      ctx.beginPath();
      ctx.moveTo(start.x * canvas.width, start.y * canvas.height);
      ctx.lineTo(end.x * canvas.width, end.y * canvas.height);
      ctx.stroke();
    }
    ctx.fillStyle = fault ? "#f87171" : "#ea580c";
    for (const landmark of landmarks) {
      ctx.beginPath();
      ctx.arc(landmark.x * canvas.width, landmark.y * canvas.height, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    const report = analyzeForm(landmarks, exercise);
    const line = bodyLineScore(
      landmarks[11]?.y ?? 0.3,
      landmarks[23]?.y ?? 0.5,
      landmarks[27]?.y ?? 0.8,
    );
    const angle = primaryAngleForExercise(movement, landmarks, exercise);
    minAngleRef.current = Math.min(minAngleRef.current, angle);
    formScoresRef.current.push(Math.round((line + report.angles.elbow) / 2));
    tickRef.current += 33;
    const snap = counterRef.current.step(angle, tickRef.current, 85);
    if (snap.reps > prevRepsRef.current) {
      const config = configForBoss(exercise);
      const avgForm =
        formScoresRef.current.length === 0
          ? 85
          : Math.round(
              formScoresRef.current.reduce((a, b) => a + b, 0) / formScoresRef.current.length,
            );
      const verdict = judgeRepFromMetrics({
        minAngle: minAngleRef.current,
        formScore: avgForm,
        config,
      });
      const cue =
        verdict === "clean"
          ? "Clean rep."
          : noRepCueForMetrics(languageCode, {
              minAngle: minAngleRef.current,
              formScore: avgForm,
              config,
            });
      registerVerdict(verdict, cue);
      prevRepsRef.current = snap.reps;
      minAngleRef.current = 180;
      formScoresRef.current = [];
    }
  }

  function startFight() {
    setBoss((current) => beginBossFight(current));
    counterRef.current = new HysteresisRepCounter(configForExercise(exercise));
    prevRepsRef.current = 0;
    minAngleRef.current = 180;
    formScoresRef.current = [];
    demoFiredRef.current = new Set();
    demoStartRef.current = performance.now();
    voiceThrottlerRef.current.reset();
  }

  async function startCamera() {
    setMode("camera");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch {
      setMode("demo");
    }
  }

  useEffect(() => {
    if (boss.status !== "fighting" || mode !== "demo") return;
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - demoStartRef.current;
      demoSteps.forEach((step, index) => {
        if (demoFiredRef.current.has(index)) return;
        if (elapsed < step.atMs) return;
        demoFiredRef.current.add(index);
        const cue =
          step.verdict === "no_rep"
            ? refereeCue(languageCode, "no_depth")
            : "Clean hit.";
        registerVerdict(step.verdict, cue);
      });
      const wave = demoRepWave(elapsed, DEMO_REP_PERIOD_MS);
      const landmarks = landmarksForDemo(movement, wave, false);
      drawPose(landmarks, false);
    }, 1000 / 30);
    return () => window.clearInterval(timer);
  }, [boss.status, mode, demoSteps, languageCode, movement, exercise, registerVerdict]);

  useEffect(() => {
    if (boss.status !== "fighting" || mode !== "camera") return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      if (!video || !landmarker) return;
      const landmarks = landmarker.detect(video).landmarks[0];
      if (landmarks) drawPose(landmarks);
    }, 33);
    return () => window.clearInterval(timer);
  }, [boss.status, mode, movement, exercise, registerVerdict]);

  useEffect(() => {
    if (boss.status !== "victory" || victoryLoggedRef.current) return;
    victoryLoggedRef.current = true;
    triggerHaptic("pr");
    void (async () => {
      const response = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: launch.exerciseId,
          exerciseName: launch.exerciseName,
          reps: boss.maxHp,
          sets: 1,
          source: "pose_boss",
          verified: true,
          formScore: 92,
          verificationMethod: "live_camera",
          transcript: `Boss cleared: ${launch.bossName} (+${BOSS_VICTORY_BONUS_XP} XP bonus)`,
          languageCode,
        }),
      });
      if (!response.ok) return;
      const saved = (await response.json()) as {
        log: {
          id: string;
          exerciseName: string;
          reps: number;
          holdSeconds: number | null;
          xpEarned: number;
        };
        celebrations?: string[];
        state: AthleteSnapshot;
      };
      onPersistedLog?.(saved);
      onBossVictory?.();
    })();
  }, [boss.status, boss.maxHp, launch, languageCode, onBossVictory, onPersistedLog]);

  const hpSegments = useMemo(
    () => Array.from({ length: boss.maxHp }, (_, index) => index < boss.currentHp),
    [boss.maxHp, boss.currentHp],
  );

  return (
    <div className="fixed inset-0 z-[80] flex flex-col bg-[#111110] text-[#f5f4f0]">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-white/[0.06] bg-[#111110]/95 px-4 py-3 backdrop-blur-md">
        <OverlayBackButton onClose={onClose} label="Exit boss fight" />
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[#9b9993]">Skill boss</p>
          <h1 className="text-lg font-semibold">{boss.bossName}</h1>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col gap-3 overflow-y-auto px-4 py-3">
        <div className="flex items-center justify-between text-xs text-[#9b9993]">
          <span className="tabular-nums">
            HP {boss.currentHp} / {boss.maxHp}
          </span>
          <span className="tabular-nums">
            Clean {boss.cleanReps} · No-rep {boss.noReps}
          </span>
        </div>
        <div className="flex gap-1">
          {hpSegments.map((filled, index) => (
            <HpSegment key={`hp-${index}`} filled={filled} />
          ))}
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-black">
          <canvas ref={canvasRef} width={390} height={280} className="h-[min(42vh,280px)] w-full" />
          <video ref={videoRef} className="hidden" playsInline muted />
          {flash === "clean" ? (
            <div className="pointer-events-none absolute inset-0 flex animate-pulse items-center justify-center bg-[#ea580c]/25 text-2xl font-black tracking-wide text-[#ea580c]">
              CLEAN HIT
            </div>
          ) : null}
          {flash === "no_rep" ? (
            <div className="pointer-events-none absolute inset-0 flex animate-pulse items-center justify-center bg-amber-500/30 text-2xl font-black tracking-wide text-amber-200">
              NO REP
            </div>
          ) : null}
        </div>

        {boss.lastCue ? (
          <p className="text-center text-sm text-[#c5d0e0]">{boss.lastCue}</p>
        ) : null}

        {boss.status === "ready" ? (
          <div className="flex flex-col gap-2">
            <p className="text-center text-xs text-[#9b9993]">
              Land clean, full-depth reps to drop boss HP. Shallow reps get called — no mercy.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode("demo");
                  startFight();
                }}
                className="min-h-[48px] rounded-xl bg-[#ea580c] text-sm font-bold text-white"
              >
                Live Demo
              </button>
              <button
                type="button"
                onClick={() => {
                  startFight();
                  void startCamera();
                }}
                className="min-h-[48px] rounded-xl border border-[#ea580c]/40 text-sm font-semibold text-[#ea580c]"
              >
                Camera
              </button>
            </div>
          </div>
        ) : null}

        {boss.status === "fighting" ? (
          <p className="text-center text-xs text-[#9b9993]">
            {mode === "demo" ? "Live Demo — no camera needed" : "Camera pose referee active"}
          </p>
        ) : null}

        {boss.status === "victory" ? (
          <div className="rounded-2xl border border-[#ea580c]/35 bg-[#191918] p-4 text-center">
            <p className="text-xl font-bold text-[#ea580c]">BOSS CLEARED</p>
            <p className="mt-2 text-sm text-[#e2e8f0]">{victoryLine(languageCode, boss.bossName)}</p>
            <p className="mt-3 inline-block rounded-xl bg-[#ea580c]/15 px-3 py-1 text-xs font-semibold text-[#ea580c]">
              +{BOSS_VICTORY_BONUS_XP} XP bonus
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 min-h-[48px] w-full rounded-xl bg-[#ea580c] text-sm font-bold text-white"
            >
              Back to Skill Web
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function HpSegment({ filled }: { filled: boolean }) {
  return (
    <span
      className={`h-2 flex-1 rounded-sm transition-[width] duration-300 ${
        filled ? "bg-[#ea580c]" : "bg-white/10"
      }`}
    />
  );
}
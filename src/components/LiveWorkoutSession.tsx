"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  MicIcon,
  ShareIcon,
  SkipForwardIcon,
  VolumeIcon,
  VolumeOffIcon,
} from "@/components/Icons";
import { playCoachVoiceCue } from "@/components/coachVoicePlayback";
import { ShareCardButton } from "@/components/ShareCardButton";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  buildHypeCue,
  buildSetCompleteCue,
  formatActiveWorkoutTitle,
  formatElapsed,
  type ActiveWorkoutSession,
} from "@/lib/activeWorkout";
import type { FormMovementId } from "@/lib/pose";
import { FORM_MOVEMENTS } from "@/lib/pose";
import { skillNodeForExercise } from "@/lib/exerciseKb";
import { formMovementIdFromTutorial, moveForNode } from "@/lib/tutorialMoves";
import type { SetSource } from "@/lib/retention";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import { OverlayBackButton } from "@/components/OverlayChrome";
import { enqueueOfflineLog } from "@/lib/offlineQueue";
import {
  buildPausedSnapshot,
  clearPausedWorkout,
  loadPausedWorkout,
  savePausedWorkout,
} from "@/lib/workoutPersistence";
import { canEasierSwap, swapCurrentExerciseForEasier } from "@/lib/workoutRegression";
import { useScreenWakeLock } from "@/lib/useScreenWakeLock";
import { triggerHaptic } from "@/lib/haptics";
import {
  adjustEntryValue,
  setEntryValue,
  adjustRestTimer,
  completeCurrentSet,
  createWorkoutSession,
  currentFlatSet,
  finishRest,
  getSessionProgress,
  progressHeader,
  nextUpLabel,
  restSecondsRemaining,
  setRestDuration,
  skipRest,
  skipCurrentExercise,
  targetLabelForSet,
  withSyncedRest,
  type WorkoutExerciseInput,
  type WorkoutSession,
} from "@/lib/workoutSession";
import type { CoachSetResult } from "@/lib/types";
import { beatLastLabelForExercise } from "@/lib/reminders";

const RPE_OPTIONS = [
  { label: "Easy", value: 6 },
  { label: "Solid", value: 7.5 },
  { label: "Hard", value: 8.5 },
  { label: "Max", value: 9.5 },
] as const;

function playRestChime(): void {
  if (typeof window === "undefined") return;
  try {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.value = 0.08;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.12);
    void ctx.close();
  } catch {
    /* ignore */
  }
}

export const PAUSED_WORKOUT_STORAGE_KEY = "repquest.live-workout.v1";

export interface PausedWorkoutBundle {
  session: ActiveWorkoutSession;
  workout: WorkoutSession;
}

export function exercisesFromActiveSession(session: ActiveWorkoutSession): WorkoutExerciseInput[] {
  return session.exercises.map((exercise) => ({
    id: exercise.id,
    name: exercise.name,
    targetSets: exercise.targetSets,
    targetReps: exercise.targetReps,
    targetHoldSeconds: exercise.targetHoldSeconds,
    restSec: exercise.restSec,
  }));
}

function movementForExercise(exerciseId: string, exerciseName: string): FormMovementId | null {
  const node = skillNodeForExercise(exerciseId, exerciseName);
  if (node) {
    const mapped = formMovementIdFromTutorial(moveForNode(node.id, node.track));
    if (mapped) return mapped;
  }
  const lower = exerciseName.toLowerCase();
  for (const item of FORM_MOVEMENTS) {
    if (lower.includes(item.exercise.toLowerCase().replace("-", " "))) return item.id;
    if (lower.includes(item.id.replace("-", " "))) return item.id;
  }
  if (lower.includes("pull") || lower.includes("row")) return "pull-up";
  if (lower.includes("push")) return "push-up";
  if (lower.includes("squat") || lower.includes("pistol")) return "squat";
  if (lower.includes("plank") || lower.includes("hollow")) return "plank";
  if (lower.includes("dip")) return "dip";
  return null;
}

function pickMimeType(): string {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function SetProgressDots({
  setNumber,
  setsInExercise,
}: {
  setNumber: number;
  setsInExercise: number;
}) {
  if (setsInExercise <= 1) return null;
  return (
    <p className="mt-2 text-center text-lg tracking-widest text-[#9b9993]" aria-label={`Set ${setNumber} of ${setsInExercise}`}>
      {Array.from({ length: setsInExercise }, (_, index) => (
        <span key={index} className={index + 1 === setNumber ? "text-[#ea580c]" : "text-white/25"}>
          {index + 1 === setNumber ? "●" : "○"}{" "}
        </span>
      ))}
    </p>
  );
}

function RestCountdownRing({
  remaining,
  total,
}: {
  remaining: number;
  total: number;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(1, total);
  const progress = Math.min(1, Math.max(0, remaining / safeTotal));
  const offset = circumference * (1 - progress);
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const label = `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;

  return (
    <svg width="140" height="140" viewBox="0 0 140 140" className="mx-auto" aria-hidden>
      <circle
        cx="70"
        cy="70"
        r={radius}
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="8"
        fill="none"
      />
      <circle
        cx="70"
        cy="70"
        r={radius}
        stroke="#ea580c"
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 70 70)"
      />
      <text
        x="70"
        y="76"
        textAnchor="middle"
        fill="#f5f4f0"
        fontSize="22"
        fontWeight="700"
        className="tabular-nums"
      >
        {label}
      </text>
    </svg>
  );
}

export function LiveWorkoutSession({
  session,
  initialWorkout,
  onPause,
  onEnd,
  onComplete,
  onPersistedLog,
  onOpenForm,
  onOpenVerify,
}: {
  session: ActiveWorkoutSession;
  initialWorkout?: WorkoutSession;
  onPause: (bundle: PausedWorkoutBundle) => void;
  onEnd: () => void;
  onComplete: (state: AthleteSnapshot) => void;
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
  onOpenForm?: (movement: FormMovementId) => void;
  onOpenVerify?: (movement: FormMovementId) => void;
}) {
  const [workout, setWorkout] = useState<WorkoutSession>(() => {
    if (initialWorkout) {
      return withSyncedRest({
        ...initialWorkout,
        restEndsAtMs: initialWorkout.restEndsAtMs ?? null,
      });
    }
    const saved = loadPausedWorkout(session);
    if (saved?.workout) {
      const restored: WorkoutSession = {
        ...saved.workout,
        restEndsAtMs: saved.restEndsAt ?? saved.workout.restEndsAtMs ?? null,
      };
      return withSyncedRest(restored);
    }
    return createWorkoutSession(
      exercisesFromActiveSession(session),
      session.exercises[0]?.restSec ?? 90,
    );
  });
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [hardSetCoach, setHardSetCoach] = useState(false);
  const [holdPhase, setHoldPhase] = useState<"idle" | "countdown" | "holding">("idle");
  const [holdCountdown, setHoldCountdown] = useState(3);
  const holdStartedAtMs = useRef<number | null>(null);

  const pauseAndSave = useCallback(() => {
    const synced = withSyncedRest(workout);
    savePausedWorkout(buildPausedSnapshot(session, synced));
    onPause({ session, workout: synced });
  }, [onPause, session, workout]);

  useOverlayBackNav(true, pauseAndSave, "live-workout-session");
  useScreenWakeLock(workout.phase !== "complete");
  const [voiceOn, setVoiceOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [tapCueText, setTapCueText] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [lastSnapshot, setLastSnapshot] = useState<AthleteSnapshot | null>(null);
  const [lastRestTotal, setLastRestTotal] = useState(90);
  const [restXpBurst, setRestXpBurst] = useState<number | null>(null);
  const [selectedRpe, setSelectedRpe] = useState<number>(7.5);
  const [priorLogs, setPriorLogs] = useState<
    { exerciseId?: string; exerciseName: string; reps: number; holdSeconds?: number | null }[]
  >([]);
  const restCuePlayed = useRef(false);
  const restTicksSpoken = useRef<Set<number>>(new Set());
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/state")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AthleteSnapshot | null) => {
        if (cancelled || !data) return;
        const logs = data.progressLogs ?? data.recentLogs ?? [];
        setPriorLogs(
          logs.map((log) => ({
            exerciseId: log.exerciseId,
            exerciseName: log.exerciseName,
            reps: log.reps,
            holdSeconds: log.holdSeconds,
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const syncedWorkout = withSyncedRest(workout);
  const flat = currentFlatSet(syncedWorkout);
  const header = progressHeader(syncedWorkout);
  const progress = getSessionProgress(syncedWorkout);
  const restRemaining = restSecondsRemaining(syncedWorkout);
  const elapsed = formatElapsed(Date.now() - workout.startedAtMs);
  const movement = flat ? movementForExercise(flat.exerciseId, flat.exerciseName) : null;

  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (workout.phase === "complete") {
      clearPausedWorkout();
      return;
    }
    savePausedWorkout(buildPausedSnapshot(session, withSyncedRest(workout)));
  }, [session, workout]);

  useEffect(() => {
    if (workout.phase !== "resting") return;
    const id = window.setInterval(() => {
      setWorkout((state) => {
        const next = withSyncedRest(state);
        return next.restRemainingSec !== state.restRemainingSec ? next : state;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [workout.phase, workout.restEndsAtMs]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      setWorkout((state) => withSyncedRest(state));
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (holdPhase !== "countdown") return;
    if (holdCountdown <= 0) {
      holdStartedAtMs.current = Date.now();
      setHoldPhase("holding");
      return;
    }
    const timer = window.setTimeout(() => setHoldCountdown((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [holdPhase, holdCountdown]);

  useEffect(() => {
    if (holdPhase !== "holding" || holdStartedAtMs.current == null) return;
    const id = window.setInterval(() => {
      const elapsed = Math.max(1, Math.round((Date.now() - holdStartedAtMs.current!) / 1000));
      setWorkout((state) => setEntryValue(state, elapsed));
    }, 200);
    return () => window.clearInterval(id);
  }, [holdPhase]);

  useEffect(() => {
    setHoldPhase("idle");
    setHoldCountdown(3);
    holdStartedAtMs.current = null;
  }, [workout.setIndex, workout.phase]);

  const playRestCue = useCallback(
    async (upcomingName: string, reps: number) => {
      if (!voiceOn) return;
      const text = buildHypeCue(
        {
          id: flat?.exerciseId ?? "workout",
          name: upcomingName,
          targetSets: flat?.setsInExercise ?? 1,
          targetReps: reps,
          targetHoldSeconds: flat?.targetHoldSeconds ?? null,
          restSec: flat?.restSec ?? 90,
        },
        reps,
        session.languageCode,
      );
      setVoiceNote("Coaching cue…");
      const spoken = await playCoachVoiceCue(text, session.languageCode);
      if (spoken.ok) {
        setTapCueText(null);
        setVoiceNote("Coach voice");
      } else {
        setTapCueText(text);
        setVoiceNote(
          spoken.reason === "blocked"
            ? "Tap speaker to play voice cue"
            : "Voice unavailable",
        );
      }
    },
    [flat, session.languageCode, voiceOn],
  );

  const playSetCompleteCue = useCallback(
    async (xpEarned: number) => {
      if (!voiceOn) return;
      const text = buildSetCompleteCue(xpEarned, session.languageCode);
      const spoken = await playCoachVoiceCue(text, session.languageCode);
      if (!spoken.ok) {
        setTapCueText(text);
        setVoiceNote(
          spoken.reason === "blocked"
            ? "Tap speaker to play voice cue"
            : "Voice unavailable",
        );
      }
    },
    [session.languageCode, voiceOn],
  );

  useEffect(() => {
    if (syncedWorkout.phase !== "resting") {
      restCuePlayed.current = false;
      restTicksSpoken.current.clear();
      setRestXpBurst(null);
      return;
    }
    if (restRemaining <= 3 && restRemaining >= 1) {
      if (!restTicksSpoken.current.has(restRemaining)) {
        restTicksSpoken.current.add(restRemaining);
        playRestChime();
      }
    }
    if (restRemaining > 0) return;
    if (restCuePlayed.current) return;
    restCuePlayed.current = true;
    const upcoming = syncedWorkout.flat[syncedWorkout.setIndex];
    void (async () => {
      playRestChime();
      triggerHaptic("tick");
      if (upcoming) {
        await playRestCue(
          upcoming.exerciseName,
          upcoming.targetHoldSeconds ?? upcoming.targetReps,
        );
      }
      setWorkout((state) => finishRest(state));
    })();
  }, [playRestCue, restRemaining, syncedWorkout]);

  async function completeSet() {
    if (workout.phase !== "active" || !flat || busy) return;
    setBusy(true);
    try {
      const holdSeconds = flat.targetHoldSeconds ? workout.entryValue : null;
      const reps = flat.targetHoldSeconds ? 0 : workout.entryValue;
      const source: SetSource = session.logSource ?? "guided";
      const logPayload = {
        exerciseId: flat.exerciseId,
        exerciseName: flat.exerciseName,
        reps,
        sets: 1,
        holdSeconds,
        source,
        rpe: selectedRpe,
        transcript: `Live session: ${session.title}`,
        languageCode: session.languageCode,
      };
      const response = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(logPayload),
      });
      if (!response.ok) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          enqueueOfflineLog(logPayload);
          setVoiceNote("Offline — set queued to sync");
        }
        throw new Error("log failed");
      }
      const saved = (await response.json()) as {
        isNewPR?: boolean;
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
      setLastSnapshot(saved.state);
      setRestXpBurst(saved.log.xpEarned);
      void playSetCompleteCue(saved.log.xpEarned);
      setHardSetCoach(selectedRpe >= 9);
      setWorkout((state) =>
        completeCurrentSet(state, workout.entryValue, {
          xpEarned: saved.log.xpEarned,
          isPr: saved.isNewPR,
        }),
      );
      if (flat.restSec) setLastRestTotal(flat.restSec);
    } catch {
      if (!navigator.onLine) {
        setWorkout((state) =>
          completeCurrentSet(state, workout.entryValue, { xpEarned: 0, isPr: false }),
        );
      } else {
        setVoiceNote("Could not save set — try again");
      }
    } finally {
      setBusy(false);
    }
  }

  async function voiceLogSet() {
    if (recording || busy) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        setRecording(false);
        setBusy(true);
        setVoiceNote("Listening…");
        try {
          const form = new FormData();
          form.set("file", blob, "set.webm");
          form.set("language_code", session.languageCode);
          const sttResponse = await fetch("/api/stt", { method: "POST", body: form });
          if (!sttResponse.ok) throw new Error("stt failed");
          const stt = (await sttResponse.json()) as { transcript: string };
          const coachResponse = await fetch("/api/coach", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: stt.transcript,
              language_code: session.languageCode,
              mode: "set",
            }),
          });
          if (!coachResponse.ok) throw new Error("coach failed");
          const coach = (await coachResponse.json()) as CoachSetResult;
          const nextReps = coach.holdSeconds ?? coach.reps;
          setWorkout((state) => setEntryValue(state, nextReps));
          setVoiceNote(`Heard: ${stt.transcript.slice(0, 48)}`);
        } catch {
          setVoiceNote("Voice log unavailable — use the stepper");
        } finally {
          setBusy(false);
        }
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
      window.setTimeout(() => {
        if (recorder.state === "recording") recorder.stop();
      }, 4500);
    } catch {
      setVoiceNote("Microphone permission needed for voice log");
    }
  }

  if (workout.phase === "complete") {
    return (
      <SessionShell title={formatActiveWorkoutTitle(session.title)} onBack={onEnd}>
        <section className="rq-card rounded-2xl border border-white/[0.08] bg-[#191918] p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
            Workout complete
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-bebas)] text-4xl leading-none text-[#f5f4f0]">
            Strong session
          </h2>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <Stat label="Sets" value={String(progress.completedSets)} />
            <Stat label="Reps" value={String(progress.totalReps)} />
            <Stat label="XP" value={`+${progress.totalXp}`} />
            <Stat label="PRs" value={String(progress.prsHit)} />
          </dl>
          {lastSnapshot ? (
            <div className="mt-4">
              <ShareCardButton
                snapshot={lastSnapshot}
                highlight={{
                  title: "Workout complete",
                  detail: `+${progress.totalXp} XP · ${progress.completedSets} sets · ${formatActiveWorkoutTitle(session.title)}`,
                }}
                className="w-full"
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => {
              if (lastSnapshot) onComplete(lastSnapshot);
              else void fetch("/api/state").then((r) => r.ok && r.json()).then((s) => s && onComplete(s as AthleteSnapshot));
              onEnd();
            }}
            className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-4 text-base font-bold text-white"
          >
            <ShareIcon size={18} />
            Done
          </button>
        </section>
      </SessionShell>
    );
  }

  return (
    <SessionShell title={formatActiveWorkoutTitle(session.title)} onBack={pauseAndSave}>
      <header className="shrink-0 border-b border-white/[0.08] px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#f5f4f0]">
              Exercise {header.exerciseIndex} of {header.exerciseCount} · Set {header.setNumber}{" "}
              of {header.setsInExercise}
            </p>
            <p className="text-xs tabular-nums text-[#9b9993]">{elapsed} elapsed</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={voiceOn ? "Mute voice cues" : "Unmute voice cues"}
              onClick={() => setVoiceOn((value) => !value)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/[0.08]"
            >
              {voiceOn ? <VolumeIcon size={18} /> : <VolumeOffIcon size={18} />}
            </button>
            <button
              type="button"
              onClick={() => setConfirmEnd(true)}
              className="min-h-[44px] rounded-full border border-white/[0.08] px-3 text-xs font-bold text-[#9b9993]"
            >
              End
            </button>
          </div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-xl bg-[#ea580c] transition-[width]"
            style={{ width: `${progress.pct}%` }}
          />
        </div>
      </header>

      <section className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4">
        {workout.phase === "active" && flat ? (
          <div className="rq-card rounded-2xl border border-white/[0.08] bg-[#191918] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
              Current exercise
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none text-[#f5f4f0]">
              {flat.exerciseName}
            </h2>
            <SetProgressDots setNumber={header.setNumber} setsInExercise={header.setsInExercise} />
            <p className="mt-2 text-base text-[#9b9993]">
              Target · {targetLabelForSet(flat)}
            </p>
            {hardSetCoach ? (
              <p className="mt-2 rounded-full border border-[#ea580c]/30 bg-[#ea580c]/10 px-3 py-1.5 text-xs font-medium text-[#ea580c]">
                Tough set — try 1 rep fewer or tap Easier
              </p>
            ) : null}
            {(() => {
              const isHold = Boolean(flat.targetHoldSeconds);
              const beat = beatLastLabelForExercise(
                priorLogs,
                flat.exerciseId,
                flat.exerciseName,
                isHold,
              );
              return beat.kind !== "first" ? (
                <p className="mt-2 inline-flex rounded-full border border-[#ea580c]/40 bg-[#ea580c]/10 px-3 py-1 text-xs font-semibold text-[#ea580c]">
                  {beat.label}
                </p>
              ) : (
                <p className="mt-2 text-xs text-[#9b9993]">{beat.label}</p>
              );
            })()}
            {movement ? (
              <div className="mt-3 flex flex-wrap gap-2 text-sm">
                {onOpenForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      pauseAndSave();
                      onOpenForm(movement);
                    }}
                    className="min-h-[44px] rounded-full border border-white/[0.08] px-3 font-semibold text-[#ea580c]"
                  >
                    See form
                  </button>
                ) : null}
                {onOpenVerify ? (
                  <button
                    type="button"
                    onClick={() => {
                      pauseAndSave();
                      onOpenVerify(movement);
                    }}
                    className="min-h-[44px] rounded-full border border-white/[0.08] px-3 font-semibold text-[#ea580c]"
                  >
                    Verify video
                  </button>
                ) : null}
              </div>
            ) : null}

            {flat.targetHoldSeconds ? (
              <div className="mt-6 space-y-3">
                {holdPhase === "idle" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setHoldCountdown(3);
                      setHoldPhase("countdown");
                    }}
                    className="min-h-[48px] w-full rounded-full border border-white/15 bg-transparent text-sm font-bold text-[#f5f4f0]"
                  >
                    Start hold
                  </button>
                ) : null}
                {holdPhase === "countdown" ? (
                  <div className="text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
                      Get ready
                    </p>
                    <p className="mt-1 font-[family-name:var(--font-bebas)] text-5xl tabular-nums text-[#ea580c]">
                      {holdCountdown || "Go!"}
                    </p>
                  </div>
                ) : null}
                {holdPhase === "holding" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setHoldPhase("idle");
                      holdStartedAtMs.current = null;
                    }}
                    className="min-h-[44px] w-full rounded-full border border-white/15 text-sm font-semibold"
                  >
                    Stop hold
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className="mt-6 flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Decrease"
                onClick={() => setWorkout((state) => adjustEntryValue(state, -1))}
                className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-2xl border border-white/[0.08] text-2xl font-bold"
              >
                −
              </button>
              <p className="min-w-[80px] text-center font-[family-name:var(--font-bebas)] text-6xl tabular-nums">
                {workout.entryValue}
              </p>
              <button
                type="button"
                aria-label="Increase"
                onClick={() => setWorkout((state) => adjustEntryValue(state, 1))}
                className="flex min-h-[52px] min-w-[52px] items-center justify-center rounded-2xl border border-white/[0.08] text-2xl font-bold"
              >
                +
              </button>
            </div>
            <p className="mt-2 text-center text-sm text-[#9b9993]">
              {flat.targetHoldSeconds ? "Seconds on hold" : "Reps this set"}
            </p>

            <div className="mt-4">
              <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
                Effort (RPE)
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {RPE_OPTIONS.map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => setSelectedRpe(option.value)}
                    className={`min-h-[44px] rounded-full px-3 text-xs font-semibold ${
                      selectedRpe === option.value
                        ? "bg-[#ea580c] text-white"
                        : "border border-white/[0.08] text-[#9b9993]"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={busy || recording}
              onClick={() => void voiceLogSet()}
              className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/[0.08] px-4 text-sm font-semibold text-[#f5f4f0]"
            >
              <MicIcon size={16} />
              {recording ? "Listening…" : "Voice log"}
            </button>

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWorkout((state) => skipCurrentExercise(state))}
                className="min-h-[44px] flex-1 text-sm font-semibold text-[#9b9993]"
              >
                Skip exercise
              </button>
              {canEasierSwap(flat.exerciseId, flat.exerciseName) ? (
                <button
                  type="button"
                  onClick={() => setWorkout((state) => swapCurrentExerciseForEasier(state))}
                  className="min-h-[44px] flex-1 rounded-full border border-[#ea580c]/40 text-sm font-semibold text-[#ea580c]"
                >
                  Easier
                </button>
              ) : null}
            </div>
            {voiceNote ? <p className="mt-2 text-xs text-[#9b9993]">{voiceNote}</p> : null}
            {tapCueText ? (
              <button
                type="button"
                onClick={() => {
                  void playCoachVoiceCue(tapCueText, session.languageCode).then((result) => {
                    if (result.ok) {
                      setTapCueText(null);
                      setVoiceNote("Coach voice");
                    }
                  });
                }}
                className="mt-2 min-h-[44px] w-full rounded-full border border-[#ea580c]/40 text-sm font-bold text-[#ea580c]"
              >
                Tap speaker to play voice cue
              </button>
            ) : null}
          </div>
        ) : (
          <div className="rq-card rounded-2xl border border-white/[0.08] bg-[#191918] p-5 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
              Rest
            </p>
            {restXpBurst != null ? (
              <p
                className="mt-2 inline-flex animate-pulse rounded-xl bg-[#ea580c] px-4 py-1.5 text-sm font-bold tabular-nums text-white"
                role="status"
              >
                +{restXpBurst} XP
              </p>
            ) : null}
            <RestCountdownRing
              remaining={restRemaining}
              total={Math.max(lastRestTotal, restRemaining)}
            />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[60, 90, 120].map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  onClick={() => {
                    setLastRestTotal(seconds);
                    setWorkout((state) => setRestDuration(state, seconds));
                  }}
                  className={`min-h-[44px] rounded-full px-4 text-sm font-semibold ${
                    restRemaining === seconds
                      ? "bg-[#ea580c] text-white"
                      : "border border-white/[0.08]"
                  }`}
                >
                  {seconds}s
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWorkout((state) => adjustRestTimer(state, 15))}
                className="min-h-[48px] flex-1 rounded-full border border-white/[0.08] text-sm font-bold"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={() => setWorkout((state) => skipRest(state))}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-[#ea580c]/40 text-sm font-bold text-[#ea580c]"
              >
                <SkipForwardIcon size={16} />
                Skip rest
              </button>
            </div>
            <p className="mt-4 text-sm text-[#9b9993]">
              Up next: {nextUpLabel(workout) ?? "Final stretch"}
            </p>
          </div>
        )}
      </section>

      {workout.phase === "active" ? (
        <div className="sticky bottom-0 border-t border-white/[0.08] bg-[#111110]/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
          <button
            type="button"
            disabled={busy}
            onClick={() => void completeSet()}
            className="min-h-[52px] w-full rounded-xl bg-[#ea580c] px-4 text-base font-bold text-white disabled:opacity-50"
          >
            {busy ? "Saving…" : "Complete set"}
          </button>
        </div>
      ) : null}

      {confirmEnd ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#191918] p-5">
            <p className="text-lg font-semibold">End workout?</p>
            <p className="mt-1 text-sm text-[#9b9993]">
              Pause saves progress. End clears this session from your device.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="min-h-[48px] flex-1 rounded-full border border-white/15 text-sm font-semibold"
              >
                Keep going
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmEnd(false);
                  pauseAndSave();
                }}
                className="min-h-[48px] flex-1 rounded-full bg-white/10 text-sm font-semibold"
              >
                Pause &amp; save
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPausedWorkout();
                  setConfirmEnd(false);
                  onEnd();
                }}
                className="min-h-[48px] flex-1 rounded-full bg-red-500/20 text-sm font-semibold text-red-300"
              >
                End workout
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </SessionShell>
  );
}

function SessionShell({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[75] flex max-w-full flex-col overflow-x-hidden bg-[#111110]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-white/[0.08] bg-[#111110]/95 px-3 py-2 backdrop-blur-md">
        {onBack ? <OverlayBackButton onClose={onBack} label="Leave workout" /> : null}
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-[#f5f4f0]">{title}</p>
      </div>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-2">
      <dt className="text-[10px] uppercase tracking-wider text-[#9b9993]">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums text-[#f5f4f0]">{value}</dd>
    </div>
  );
}
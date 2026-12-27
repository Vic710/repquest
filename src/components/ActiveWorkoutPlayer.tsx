"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { FlameIcon } from "@/components/Icons";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import {
  REST_PRESETS,
  activeRestSecondsLeft,
  adjustRest,
  advanceAfterRest,
  afterSetLogged,
  buildHypeCue,
  createWorkoutState,
  currentExercise,
  formatActiveWorkoutTitle,
  formatElapsed,
  nextExerciseAfterRest,
  setRestPreset,
  skipRest,
  targetLabel,
  targetRepsForExercise,
  type ActiveWorkoutSession,
  type ActiveWorkoutMachineState,
} from "@/lib/activeWorkout";
import { useScreenWakeLock } from "@/lib/useScreenWakeLock";
import { triggerHaptic } from "@/lib/haptics";
import { ShareCardButton } from "@/components/ShareCardButton";
import { playCoachVoiceCue } from "@/components/coachVoicePlayback";
import type { SetSource } from "@/lib/retention";

export function ActiveWorkoutPlayer({
  session,
  onExit,
  onComplete,
  onPersistedLog,
}: {
  session: ActiveWorkoutSession;
  onExit: () => void;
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
}) {
  const [machine, setMachine] = useState<ActiveWorkoutMachineState>(() => createWorkoutState(session));
  const [voiceCoaching, setVoiceCoaching] = useState(true);
  const [busy, setBusy] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [pendingCueText, setPendingCueText] = useState<string | null>(null);
  const [lastSnapshot, setLastSnapshot] = useState<AthleteSnapshot | null>(null);
  const restEndHandled = useRef(false);
  const restSecondsLeft = activeRestSecondsLeft(machine);

  useScreenWakeLock(machine.phase !== "complete");

  const exercise = currentExercise(session, machine);
  const exerciseCount = session.exercises.length;
  const elapsedMs = Date.now() - machine.startedAtMs;
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((value) => value + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const playHype = useCallback(
    async (targetExercise = exercise, repsOverride?: number) => {
      if (!voiceCoaching || !targetExercise) return;
      const reps = repsOverride ?? targetRepsForExercise(targetExercise);
      const text = buildHypeCue(targetExercise, reps, session.languageCode);
      setVoiceNote("Coach voice…");
      const spoken = await playCoachVoiceCue(text, session.languageCode);
      if (spoken.ok) {
        setPendingCueText(null);
        setVoiceNote("Coach voice");
      } else {
        setPendingCueText(text);
        setVoiceNote(
          spoken.reason === "blocked"
            ? "Tap speaker to play voice cue"
            : "Voice unavailable",
        );
      }
    },
    [exercise, session.languageCode, voiceCoaching],
  );

  useEffect(() => {
    if (machine.phase !== "rest") return;
    const id = window.setInterval(() => {
      setMachine((state) => {
        const nextLeft = activeRestSecondsLeft(state);
        return nextLeft !== state.restSecondsLeft ? { ...state, restSecondsLeft: nextLeft } : state;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [machine.phase, machine.restEndsAtMs]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      setMachine((state) => {
        const nextLeft = activeRestSecondsLeft(state);
        return { ...state, restSecondsLeft: nextLeft };
      });
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  useEffect(() => {
    if (machine.phase !== "rest") {
      restEndHandled.current = false;
      return;
    }
    if (restSecondsLeft > 0) return;
    if (restEndHandled.current) return;
    restEndHandled.current = true;
    const upcoming = nextExerciseAfterRest(session, machine);
    void (async () => {
      triggerHaptic("tick");
      if (upcoming) await playHype(upcoming, targetRepsForExercise(upcoming));
      setMachine((state) => advanceAfterRest(session, state));
    })();
  }, [machine, playHype, restSecondsLeft, session]);

  async function completeSet() {
    if (!exercise || machine.phase !== "work" || busy) return;
    setBusy(true);
    try {
      const holdSeconds = exercise.targetHoldSeconds ? machine.reps : null;
      const reps = exercise.targetHoldSeconds ? 0 : machine.reps;
      const source: SetSource = session.logSource ?? "manual";
      const response = await fetch("/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          reps,
          sets: 1,
          holdSeconds,
          source,
          transcript: `Active session: ${session.title}`,
          coachCue: exercise.cue ?? "",
          languageCode: session.languageCode,
        }),
      });
      if (!response.ok) throw new Error("Could not log set");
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
      setLastSnapshot(saved.state);
      setMachine((state) =>
        afterSetLogged(session, state, {
          reps: machine.reps,
          xpEarned: saved.log.xpEarned,
          streak: saved.state.profile.currentStreak,
        }),
      );
    } catch {
      setVoiceNote("Could not save set — try again");
    } finally {
      setBusy(false);
    }
  }

  function handleSkipRest() {
    setMachine((state) => skipRest(session, state));
  }

  function adjustReps(delta: number) {
    if (machine.phase !== "work") return;
    setMachine((state) => ({
      ...state,
      reps: Math.max(1, state.reps + delta),
    }));
  }

  if (machine.phase === "complete") {
    const streak = machine.streakAfter ?? 0;
    return (
      <ResourceOverlay title={formatActiveWorkoutTitle(session.title)} onExit={onExit}>
        <MotionCard>
          <p className="text-xs uppercase tracking-[0.24em] text-[#ea580c]">Workout complete</p>
          <h2 className="mt-2 font-[family-name:var(--font-bebas)] text-4xl leading-none">
            Nice work — session logged
          </h2>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <Stat label="Total sets" value={String(machine.totals.totalSets)} />
            <Stat label="Total reps" value={String(machine.totals.totalReps)} />
            <Stat label="XP earned" value={`+${machine.totals.totalXp}`} />
            <Stat label="Duration" value={formatElapsed(Date.now() - machine.startedAtMs)} />
          </dl>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-sm font-semibold tabular-nums text-[#f5f4f0]">
            <FlameIcon size={16} className="text-[#ea580c]" />
            Streak {streak} day{streak === 1 ? "" : "s"}
          </p>
          {lastSnapshot ? (
            <div className="mt-4">
              <ShareCardButton
                snapshot={lastSnapshot}
                highlight={{
                  title: "Workout complete",
                  detail: `+${machine.totals.totalXp} XP · ${machine.totals.totalSets} sets · ${formatActiveWorkoutTitle(session.title)}`,
                }}
              />
            </div>
          ) : null}
          <button
            type="button"
            onClick={() => {
              if (lastSnapshot) onComplete(lastSnapshot);
              else void fetch("/api/state").then((response) => response.ok && response.json()).then((state) => state && onComplete(state as AthleteSnapshot));
              onExit();
            }}
            className="mt-4 min-h-[48px] w-full rounded-xl bg-[#ea580c] px-4 text-base font-bold text-white"
          >
            Done · View Progress
          </button>
        </MotionCard>
      </ResourceOverlay>
    );
  }

  return (
    <ResourceOverlay title={formatActiveWorkoutTitle(session.title)} onExit={onExit}>
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{formatActiveWorkoutTitle(session.title)}</p>
          <p className="text-xs text-[#9b9993]">
            Exercise {machine.progress.exerciseIndex + 1} of {exerciseCount} ·{" "}
            {formatElapsed(Date.now() - machine.startedAtMs)}
          </p>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[44px] shrink-0 rounded-full border border-white/15 px-4 text-sm font-bold"
        >
          Exit
        </button>
      </header>

      <MotionCard>
        {machine.phase === "work" && exercise ? (
          <>
            <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">Current exercise</p>
            <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">{exercise.name}</h2>
            <p className="mt-2 text-sm text-[#9b9993]">
              Set {machine.progress.setNumber} of {exercise.targetSets} · Target {targetLabel(exercise)}
            </p>
            {exercise.cue ? <p className="mt-2 text-sm text-[#c5d0e0]">{exercise.cue}</p> : null}
            <div className="mt-6 flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Decrease reps"
                onClick={() => adjustReps(-1)}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border border-white/15 text-2xl font-bold"
              >
                −
              </button>
              <p className="min-w-[72px] text-center font-[family-name:var(--font-bebas)] text-5xl">
                {machine.reps}
              </p>
              <button
                type="button"
                aria-label="Increase reps"
                onClick={() => adjustReps(1)}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl border border-white/15 text-2xl font-bold"
              >
                +
              </button>
            </div>
            <p className="mt-1 text-center text-xs text-[#9b9993]">
              {exercise.targetHoldSeconds ? "Seconds on hold" : "Reps this set"}
            </p>
            <button
              type="button"
              disabled={busy}
              onClick={() => void completeSet()}
              className="mt-6 min-h-[52px] w-full rounded-xl bg-[#ea580c] px-4 text-base font-bold text-white disabled:opacity-50"
            >
              {busy ? "Saving…" : "Complete Set"}
            </button>
          </>
        ) : (
          <>
            <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">Rest timer</p>
            <p className="mt-2 font-[family-name:var(--font-bebas)] text-6xl leading-none">
              {restSecondsLeft}s
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {REST_PRESETS.map((seconds) => (
                <button
                  key={seconds}
                  type="button"
                  onClick={() => setMachine((state) => setRestPreset(state, seconds))}
                  className={`min-h-[44px] rounded-full px-3 text-sm font-semibold ${
                    machine.restDuration === seconds
                      ? "bg-[#ea580c] text-white"
                      : "border border-white/15"
                  }`}
                >
                  {seconds}s
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMachine((state) => adjustRest(state, -15))}
                className="min-h-[44px] flex-1 rounded-full border border-white/15 text-sm font-bold"
              >
                −15s
              </button>
              <button
                type="button"
                onClick={() => setMachine((state) => adjustRest(state, 15))}
                className="min-h-[44px] flex-1 rounded-full border border-white/15 text-sm font-bold"
              >
                +15s
              </button>
              <button
                type="button"
                onClick={handleSkipRest}
                className="min-h-[44px] flex-1 rounded-full border border-[#ea580c]/40 text-sm font-bold text-[#ea580c]"
              >
                Skip Rest
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                const upcoming = nextExerciseAfterRest(session, machine);
                if (upcoming) void playHype(upcoming);
              }}
              className="mt-4 min-h-[44px] w-full rounded-full border border-white/15 text-sm font-bold"
            >
              Announce next set
            </button>
          </>
        )}

        <label className="mt-6 flex min-h-[44px] items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 px-3 text-sm">
          <span>Coach voice</span>
          <input
            type="checkbox"
            checked={voiceCoaching}
            onChange={(event) => setVoiceCoaching(event.target.checked)}
            className="h-5 w-5 accent-[#ea580c]"
          />
        </label>
        {voiceNote ? <p className="mt-2 text-xs text-[#9b9993]">{voiceNote}</p> : null}
        {pendingCueText ? (
          <button
            type="button"
            onClick={() => {
              void playCoachVoiceCue(pendingCueText, session.languageCode).then((result) => {
                if (result.ok) {
                  setPendingCueText(null);
                  setVoiceNote("Coach voice");
                }
              });
            }}
            className="mt-2 min-h-[44px] w-full rounded-full border border-[#ea580c]/40 text-sm font-bold text-[#ea580c]"
          >
            Tap speaker to play voice cue
          </button>
        ) : null}
      </MotionCard>
    </ResourceOverlay>
  );
}

function ResourceOverlay({
  title,
  onExit,
  children,
}: {
  title: string;
  onExit: () => void;
  children: ReactNode;
}) {
  useOverlayBackNav(true, onExit, "active-workout-player");
  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-[#111110]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {children}
    </div>
  );
}

function MotionCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col overflow-y-auto px-4 py-4">
      <section className="rq-card flex-1 rounded-2xl p-5">{children}</section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
      <dt className="text-[10px] uppercase tracking-wider text-[#9b9993]">{label}</dt>
      <dd className="text-lg font-semibold">{value}</dd>
    </div>
  );
}
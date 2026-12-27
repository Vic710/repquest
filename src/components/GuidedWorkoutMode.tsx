"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playCoachVoiceCue } from "@/components/coachVoicePlayback";
import { RecoveryModeCard } from "@/components/RecoveryModeCard";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona, EquipmentOption } from "@/lib/userProfile";
import { resolvePlanDayForAthlete } from "@/lib/athletePlan";
import {
  ATHLETE_LEVELS,
  GOAL_LABELS,
  LEVEL_LABELS,
  RESOLUTION_GOALS,
  completedDayLocksSets,
  generateResolutionPlan,
  getDayWorkout,
  getPlanCompletionStats,
  isAthleteLevel,
  isResolutionGoal,
  type AthleteLevel,
  type PlanDay,
  type PrescribedExercise,
  type ResolutionGoal,
} from "@/lib/workoutPlans";
import type { SoreMuscleGroup } from "@/lib/recovery";
import { triggerHaptic } from "@/lib/haptics";
import { commitAppScreen } from "@/lib/rqBackNav";
import { useAppScreenHistoryRestore } from "@/lib/useAppScreenHistory";
import { useScreenWakeLock } from "@/lib/useScreenWakeLock";

const LANGUAGE_OPTIONS = [
  { code: "en-IN", label: "EN" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "mr-IN", label: "मराठी" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "te-IN", label: "తెలుగు" },
  { code: "bn-IN", label: "বাংলা" },
] as const;

export interface GuidedSetLog {
  exerciseId: string;
  exerciseName: string;
  reps: number;
  holdSeconds?: number;
  setNumber: number;
}

export interface GuidedWorkoutModeProps {
  goal?: ResolutionGoal;
  level?: AthleteLevel;
  languageCode?: string;
  completedDays?: number[];
  onCompleteSet?: (entry: GuidedSetLog) => void | Promise<void>;
  onCompleteDay?: (dayNumber: number) => void;
  onStartWorkout?: (day: PlanDay) => void;
  coachPersona?: CoachPersona;
  onStartRecovery?: (session: ActiveWorkoutSession) => void;
  onRecoveryQuickComplete?: (group: SoreMuscleGroup) => Promise<void>;
  onRecoveryAnnounce?: (message: string) => void;
  equipment?: EquipmentOption;
}

interface RestTimerState {
  sessionKey: string;
  exerciseName: string;
  nextCue: string;
  totalSeconds: number;
  remainingSeconds: number;
  endsAtMs: number;
  paused: boolean;
}

function restRemainingSeconds(rest: RestTimerState): number {
  if (rest.paused) return rest.remainingSeconds;
  return Math.max(0, Math.ceil((rest.endsAtMs - Date.now()) / 1000));
}

function sessionId(goal: ResolutionGoal, level: AthleteLevel, dayNumber: number): string {
  return `${goal}|${level}|${dayNumber}`;
}

function uniqueDays(days: number[]): number[] {
  return [...new Set(days.filter((day) => Number.isInteger(day) && day >= 1 && day <= 30))].sort(
    (a, b) => a - b,
  );
}

function resolveGoal(value: ResolutionGoal | undefined): ResolutionGoal {
  return value && isResolutionGoal(value) ? value : "first_pullup";
}

function resolveLevel(value: AthleteLevel | undefined): AthleteLevel {
  return value && isAthleteLevel(value) ? value : "beginner";
}

function resolveLanguage(value: string | undefined): string {
  return LANGUAGE_OPTIONS.some((option) => option.code === value) ? (value as string) : "en-IN";
}

function restCue(languageCode: string, nextLabel: string): string {
  switch (languageCode) {
    case "hi-IN":
      return `आराम खत्म। अगला सेट: ${nextLabel}। साँस लो और शुरू करो।`;
    case "mr-IN":
      return `विश्रांती संपली. पुढचा सेट: ${nextLabel}. श्वास घ्या आणि सुरू करा.`;
    case "ta-IN":
      return `ஓய்வு முடிந்தது. அடுத்த செட்: ${nextLabel}. மூச்சை இழுத்து தொடங்குங்கள்.`;
    case "te-IN":
      return `విశ్రాంతి ముగిసింది. తదుపరి సెట్: ${nextLabel}. ఊపిరి తీసుకుని మొదలుపెట్టండి.`;
    case "bn-IN":
      return `বিশ্রাম শেষ। পরের সেট: ${nextLabel}। শ্বাস নাও এবং শুরু করো।`;
    default:
      return `Rest over. Next set: ${nextLabel}. Brace and go.`;
  }
}

function setKey(exerciseId: string, setNumber: number): string {
  return `${exerciseId}:${setNumber}`;
}

function nextIncompleteLabel(day: PlanDay, logged: Set<string>): string {
  for (const exercise of day.exercises) {
    for (let setNumber = 1; setNumber <= exercise.sets; setNumber += 1) {
      if (!logged.has(setKey(exercise.exerciseId, setNumber))) {
        const target = exercise.targetHoldSeconds
          ? `${exercise.targetHoldSeconds}s hold`
          : `${exercise.targetReps ?? 0} reps`;
        return `${exercise.name}, set ${setNumber}, ${target}`;
      }
    }
  }
  return "session complete";
}

function allSetsLogged(day: PlanDay, logged: Set<string>): boolean {
  return day.exercises.every((exercise) =>
    Array.from({ length: exercise.sets }, (_, index) =>
      logged.has(setKey(exercise.exerciseId, index + 1)),
    ).every(Boolean),
  );
}

async function playChime(): Promise<void> {
  const AudioContextCtor =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return;
  const context = new AudioContextCtor();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 880;
  gain.gain.value = 0.05;
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start();
  await new Promise((resolve) => window.setTimeout(resolve, 220));
  oscillator.stop();
  await context.close();
}

export function GuidedWorkoutMode({
  goal,
  level,
  languageCode,
  completedDays = [],
  onCompleteSet,
  onCompleteDay,
  onStartWorkout,
  coachPersona = "encouraging",
  onStartRecovery,
  onRecoveryQuickComplete,
  onRecoveryAnnounce,
  equipment = "none",
}: GuidedWorkoutModeProps) {
  const [selectedGoal, setSelectedGoal] = useState<ResolutionGoal>(resolveGoal(goal));
  const [selectedLevel, setSelectedLevel] = useState<AthleteLevel>(resolveLevel(level));
  const [selectedLanguage, setSelectedLanguage] = useState(resolveLanguage(languageCode));
  const [selectedDay, setSelectedDay] = useState(1);
  const [logsBySession, setLogsBySession] = useState<Record<string, string[]>>({});
  const [localCompletedDays, setLocalCompletedDays] = useState<number[]>([]);
  const [repeatingDay, setRepeatingDay] = useState<number | null>(null);
  const [rest, setRest] = useState<RestTimerState | null>(null);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [tapToSpeakText, setTapToSpeakText] = useState<string | null>(null);
  const [busySet, setBusySet] = useState<string | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  useAppScreenHistoryRestore((state) => {
    if (state.rqPlanDay && state.rqPlanDay !== selectedDay) {
      setSelectedDay(state.rqPlanDay);
    }
    if (typeof state.rqPlanCustomize === "boolean") {
      setCustomizeOpen(state.rqPlanCustomize);
    }
  });

  const pickPlanDay = useCallback((dayNumber: number) => {
    if (dayNumber === selectedDay) return;
    setSelectedDay(dayNumber);
    commitAppScreen({ rqTab: "plan", rqPlanDay: dayNumber });
  }, [selectedDay]);

  const setCustomizeOpenTracked = useCallback((open: boolean) => {
    setCustomizeOpen(open);
    commitAppScreen({ rqTab: "plan", rqPlanDay: selectedDay, rqPlanCustomize: open });
  }, [selectedDay]);
  const cueLock = useRef(false);

  const currentSession = sessionId(selectedGoal, selectedLevel, selectedDay);
  const loggedSets = useMemo(
    () => new Set(logsBySession[currentSession] ?? []),
    [currentSession, logsBySession],
  );
  const mergedCompletedDays = useMemo(
    () => uniqueDays([...completedDays, ...localCompletedDays]),
    [completedDays, localCompletedDays],
  );

  const plan = useMemo(
    () => generateResolutionPlan(selectedGoal, selectedLevel),
    [selectedGoal, selectedLevel],
  );
  const day = useMemo(
    () => resolvePlanDayForAthlete(selectedGoal, selectedLevel, selectedDay, equipment),
    [equipment, selectedDay, selectedGoal, selectedLevel],
  );
  const stats = getPlanCompletionStats(plan, mergedCompletedDays);
  const languageLabel =
    LANGUAGE_OPTIONS.find((option) => option.code === selectedLanguage)?.label ?? "EN";
  const customizeSummary = `${GOAL_LABELS[selectedGoal]} · ${LEVEL_LABELS[selectedLevel]} · ${languageLabel}`;

  const dayLocked = completedDayLocksSets(
    mergedCompletedDays,
    day.dayNumber,
    repeatingDay === day.dayNumber,
  );
  const activeRest = rest?.sessionKey === currentSession ? rest : null;
  const [, setRestClockTick] = useState(0);
  const activeRestRemaining = activeRest ? restRemainingSeconds(activeRest) : 0;

  const restActive = Boolean(activeRest && !activeRest.paused && activeRestRemaining > 0);
  const restCueText = activeRest && activeRestRemaining <= 0 ? activeRest.nextCue : null;

  useScreenWakeLock(Boolean(activeRest && activeRestRemaining > 0));

  useEffect(() => {
    if (!activeRest || activeRest.paused) return;
    const timer = window.setInterval(() => setRestClockTick((value) => value + 1), 250);
    return () => window.clearInterval(timer);
  }, [activeRest?.endsAtMs, activeRest?.paused]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "visible") setRestClockTick((value) => value + 1);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const playVoiceCue = useCallback(
    async (text: string) => {
      setVoiceStatus("Coach voice…");
      const result = await playCoachVoiceCue(text, selectedLanguage);
      if (result.ok) {
        setTapToSpeakText(null);
        setVoiceStatus("Coach voice");
        return;
      }
      setTapToSpeakText(text);
      if (result.reason === "blocked") {
        setVoiceStatus("Tap speaker to play voice cue");
      } else {
        await playChime();
        setVoiceStatus("Voice unavailable · rest chime only");
      }
    },
    [selectedLanguage],
  );

  useEffect(() => {
    if (!restCueText) return;
    window.dispatchEvent(
      new CustomEvent("repquest:announce", { detail: "Rest complete. Time for the next set." }),
    );
  }, [restCueText]);

  useEffect(() => {
    if (!restCueText || cueLock.current) return;
    cueLock.current = true;
    void playVoiceCue(restCueText).finally(() => {
      cueLock.current = false;
    });
  }, [playVoiceCue, restCueText]);

  async function logSet(exercise: PrescribedExercise, setNumber: number) {
    const key = setKey(exercise.exerciseId, setNumber);
    if (dayLocked || loggedSets.has(key) || busySet) return;
    setBusySet(key);
    try {
      await onCompleteSet?.({
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.name,
        reps: exercise.targetReps ?? 0,
        holdSeconds: exercise.targetHoldSeconds,
        setNumber,
      });
      const nextLogged = new Set(loggedSets);
      nextLogged.add(key);
      setLogsBySession((current) => ({
        ...current,
        [currentSession]: [...nextLogged],
      }));
      triggerHaptic("log");

      if (allSetsLogged(day, nextLogged)) {
        setRest(null);
        if (!mergedCompletedDays.includes(day.dayNumber)) {
          setLocalCompletedDays((current) => uniqueDays([...current, day.dayNumber]));
          onCompleteDay?.(day.dayNumber);
        }
        return;
      }

      const nextLabel = nextIncompleteLabel(day, nextLogged);
      cueLock.current = false;
      setRest({
        sessionKey: currentSession,
        exerciseName: exercise.name,
        nextCue: restCue(selectedLanguage, nextLabel),
        totalSeconds: exercise.restSeconds,
        remainingSeconds: exercise.restSeconds,
        endsAtMs: Date.now() + exercise.restSeconds * 1000,
        paused: false,
      });
    } finally {
      setBusySet(null);
    }
  }

  const restProgress =
    activeRest && activeRest.totalSeconds > 0
      ? Math.min(
          100,
          Math.round(
            ((activeRest.totalSeconds - activeRestRemaining) / activeRest.totalSeconds) * 100,
          ),
        )
      : 0;

  return (
    <section className="rq-card mx-auto w-full max-w-5xl rounded-3xl p-5 text-[#f4f7fb] md:p-7">
      <header className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.22em] text-[#C8F135]">Guided Workout Mode</p>
          <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl text-[#F4F6F8]">
            30-Day New Year Resolution
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-snug text-[#94A0B4]">
            Hit Start today&apos;s workout — rest timer and voice cues handle the pacing.
          </p>
        </div>
        <div className="rounded-2xl border border-[#C8F135]/25 bg-[var(--accent-soft)] px-4 py-3 text-sm">
          <p className="text-[10px] uppercase tracking-wider text-[#C8F135]">Plan progress</p>
          <p className="mt-1 text-lg font-semibold text-[#F4F6F8]">
            {stats.completedCount}/30 days · {stats.completionPercent}%
          </p>
          <p className="text-xs text-[#94A0B4]">
            <span className="text-[var(--warning)]">Plan streak {stats.currentStreak}</span> · Next day{" "}
            {stats.nextIncompleteDay ?? "done"}
          </p>
        </div>
      </header>

      <div className="mt-4 rounded-3xl border border-[#C8F135]/25 bg-[#C8F135]/5 p-4 md:p-5">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8F135]">
          Day {day.dayNumber} · {day.kind === "recovery" ? "Recovery" : "Today"}
        </p>
        <h3 className="mt-1 text-xl font-semibold text-[#F4F6F8] md:text-2xl">{day.focusTitle}</h3>
        {onStartWorkout ? (
          <button
            type="button"
            onClick={() => onStartWorkout(day)}
            className="mt-3 min-h-[52px] w-full rounded-full bg-[#C8F135] px-4 text-base font-bold text-[#0A0C10]"
          >
            Start today&apos;s workout
          </button>
        ) : null}
        <p className="mt-2 text-sm text-[#94A0B4]">{day.warmupCue}</p>
      </div>

      <div className="mt-5">
        <p className="text-xs uppercase tracking-wider text-[#94A0B4]">30-day strip</p>
        <div className="mt-2 flex gap-1.5 overflow-x-auto pb-2">
          {plan.days.map((planDay) => {
            const done = mergedCompletedDays.includes(planDay.dayNumber);
            const active = planDay.dayNumber === selectedDay;
            return (
              <button
                key={planDay.dayNumber}
                type="button"
                onClick={() => pickPlanDay(planDay.dayNumber)}
                className={`min-h-[44px] min-w-[44px] rounded-xl border text-xs font-semibold ${
                  done && active
                    ? "border-[#C8F135] bg-[#C8F135] text-[#0A0C10] ring-2 ring-[#C8F135]/50"
                    : done
                      ? "border-[#C8F135]/45 bg-[var(--accent-soft)] text-[#C8F135]"
                      : active
                        ? "border-[#C8F135] bg-[#C8F135] text-[#0A0C10]"
                        : planDay.kind === "recovery"
                          ? "border-white/10 bg-white/5 text-[#94A0B4]"
                          : "border-white/10 bg-[#0b1018] text-white"
                }`}
                aria-label={`Day ${planDay.dayNumber}${done ? ", completed" : ""}`}
              >
                {done ? `${planDay.dayNumber} ✓` : planDay.dayNumber}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 bg-black/20">
        <button
          type="button"
          onClick={() => setCustomizeOpenTracked(!customizeOpen)}
          className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
          aria-expanded={customizeOpen}
        >
          <span className="text-xs font-semibold uppercase tracking-wider text-[#94A0B4]">
            Customize plan
          </span>
          <span className="hidden truncate text-sm text-[#c5d0e0] sm:inline">{customizeSummary}</span>
        </button>
        {customizeOpen ? (
          <div className="grid gap-3 border-t border-white/10 px-4 pb-4 pt-3 md:grid-cols-3">
            <label className="text-xs uppercase tracking-wider text-[#94A0B4]">
              Goal
              <select
                value={selectedGoal}
                onChange={(event) => setSelectedGoal(event.target.value as ResolutionGoal)}
                className="mt-1 w-full rounded-2xl border border-white/10 bg-[var(--surface-2)] px-3 py-2 text-sm text-white outline-none focus:border-[#C8F135]"
              >
                {RESOLUTION_GOALS.map((item) => (
                  <option key={item} value={item}>
                    {GOAL_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wider text-[#94A0B4]">
              Level
              <select
                value={selectedLevel}
                onChange={(event) => setSelectedLevel(event.target.value as AthleteLevel)}
                className="mt-1 w-full rounded-2xl border border-white/10 bg-[var(--surface-2)] px-3 py-2 text-sm text-white outline-none focus:border-[#C8F135]"
              >
                {ATHLETE_LEVELS.map((item) => (
                  <option key={item} value={item}>
                    {LEVEL_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wider text-[#94A0B4]">
              Voice language
              <select
                value={selectedLanguage}
                onChange={(event) => setSelectedLanguage(event.target.value)}
                className="mt-1 w-full rounded-2xl border border-white/10 bg-[var(--surface-2)] px-3 py-2 text-sm text-white outline-none focus:border-[#C8F135]"
              >
                {LANGUAGE_OPTIONS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <p className="border-t border-white/10 px-4 pb-3 pt-0 text-sm text-[#94A0B4] sm:hidden">
            {customizeSummary}
          </p>
        )}
      </div>

      {onStartRecovery && onRecoveryQuickComplete ? (
        <div className="mt-4">
          <RecoveryModeCard
            languageCode={
              LANGUAGE_OPTIONS.some((o) => o.code === selectedLanguage)
                ? (selectedLanguage as LanguageCode)
                : "en-IN"
            }
            coachPersona={coachPersona}
            onStartSession={onStartRecovery}
            onQuickComplete={onRecoveryQuickComplete}
            onAnnounce={onRecoveryAnnounce}
          />
        </div>
      ) : null}

      <div className="mt-4 rounded-3xl border border-white/8 bg-black/20 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#C8F135]">
              Session · {day.kind === "recovery" ? "Recovery" : "Training"}
            </p>
            <p className="mt-2 text-sm text-[#c5d0e0]">Log sets here or use Start today&apos;s workout above.</p>
          </div>
          <div className="rounded-2xl bg-white/5 px-3 py-2 text-sm">
            <p className="text-[10px] uppercase tracking-wider text-[#94A0B4]">Estimated</p>
            <p className="font-semibold">{day.estimatedMinutes} min</p>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {day.exercises.map((exercise) => (
            <article key={exercise.exerciseId} className="rounded-2xl border border-white/8 bg-[#0b1018] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="font-semibold">{exercise.name}</h4>
                  <p className="mt-1 text-sm text-[#94A0B4]">{exercise.formCue}</p>
                </div>
                <p className="text-xs text-[#94A0B4]">
                  {exercise.sets} sets ·{" "}
                  {exercise.targetHoldSeconds
                    ? `${exercise.targetHoldSeconds}s hold`
                    : `${exercise.targetReps} reps`}{" "}
                  · {exercise.restSeconds}s rest
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {Array.from({ length: exercise.sets }, (_, index) => {
                  const setNumber = index + 1;
                  const key = setKey(exercise.exerciseId, setNumber);
                  const done = dayLocked || loggedSets.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={done || busySet !== null}
                      onClick={() => void logSet(exercise, setNumber)}
                      aria-label={done ? `Set ${setNumber} logged` : `Quick log set ${setNumber}`}
                      className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border px-2 text-xs font-medium ${
                        done
                          ? "border-[#C8F135]/40 bg-[#C8F135]/15 text-[#C8F135]"
                          : "border-white/10 bg-white/[0.04] text-[#94A0B4] hover:border-white/20 hover:text-[#c5d0e0] disabled:opacity-50"
                      }`}
                    >
                      {done ? "✓" : setNumber}
                    </button>
                  );
                })}
              </div>
            </article>
          ))}
        </div>

        {mergedCompletedDays.includes(day.dayNumber) ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C8F135]/30 bg-[var(--accent-soft)] px-4 py-3 text-sm text-[#C8F135]">
            <p className="text-[#F4F6F8]">
              Day {day.dayNumber} complete. Recover well and come back for the next session.
            </p>
            {dayLocked ? (
              <button
                type="button"
                onClick={() => setRepeatingDay(day.dayNumber)}
                className="rounded-full border border-[#C8F135]/40 px-3 py-1 text-xs font-semibold text-[#C8F135]"
              >
                Repeat day
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {activeRest ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-3xl border border-[#C8F135]/30 bg-[var(--accent-soft)] p-5 md:flex-row md:justify-between">
          <RestRing
            remaining={activeRestRemaining}
            progress={restProgress}
            paused={activeRest.paused}
          />
          <div className="flex-1">
            <p className="text-xs uppercase tracking-[0.2em] text-[#C8F135]">Live rest timer</p>
            <p className="mt-1 text-lg font-semibold">After {activeRest.exerciseName}</p>
            <p className="mt-1 text-sm text-[#c5d0e0]">
              {activeRestRemaining > 0
                ? activeRest.paused
                  ? "Paused. Resume when you are ready."
                  : "Breathe. The next cue plays when rest hits zero."
                : "Rest complete. Time for the next set."}
            </p>
            {voiceStatus ? <p className="mt-2 text-xs text-[#C8F135]">{voiceStatus}</p> : null}
            {tapToSpeakText ? (
              <button
                type="button"
                onClick={() => void playVoiceCue(tapToSpeakText)}
                className="mt-2 min-h-[44px] w-full rounded-full border border-[#C8F135]/40 text-sm font-bold text-[#C8F135]"
              >
                Tap speaker to play voice cue
              </button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setRest((current) => {
                  if (!current) return current;
                  const nextRemaining = restRemainingSeconds(current) + 15;
                  return {
                    ...current,
                    remainingSeconds: nextRemaining,
                    totalSeconds: current.totalSeconds + 15,
                    endsAtMs: Date.now() + nextRemaining * 1000,
                    paused: false,
                  };
                })
              }
              className="rounded-full border border-white/15 px-3 py-2 text-xs font-semibold"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() =>
                setRest((current) => {
                  if (!current) return current;
                  if (!current.paused) {
                    const remaining = restRemainingSeconds(current);
                    return { ...current, paused: true, remainingSeconds: remaining };
                  }
                  return {
                    ...current,
                    paused: false,
                    endsAtMs: Date.now() + current.remainingSeconds * 1000,
                  };
                })
              }
              className="rounded-full border border-white/15 px-3 py-2 text-xs font-semibold"
            >
              {activeRest.paused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() =>
                setRest((current) =>
                  current
                    ? { ...current, remainingSeconds: 0, endsAtMs: Date.now(), paused: false }
                    : current,
                )
              }
              className="rounded-full border border-white/15 px-3 py-2 text-xs font-semibold"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => void playVoiceCue(activeRest.nextCue)}
              className="rounded-full bg-[#C8F135] px-3 py-2 text-xs font-bold text-[#0A0C10]"
            >
              Voice cue
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function RestRing({
  remaining,
  progress,
  paused,
}: {
  remaining: number;
  progress: number;
  paused: boolean;
}) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" className="shrink-0" aria-hidden="true">
      <circle cx="48" cy="48" r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
      <circle
        cx="48"
        cy="48"
        r={radius}
        stroke={paused ? "var(--warning)" : "var(--accent)"}
        strokeWidth="8"
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 48 48)"
      />
      <text x="48" y="53" textAnchor="middle" fill="#f4f7fb" fontSize="18" fontWeight="700">
        {remaining}s
      </text>
    </svg>
  );
}

export default GuidedWorkoutMode;

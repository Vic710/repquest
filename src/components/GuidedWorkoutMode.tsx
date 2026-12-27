"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { playCoachVoiceCue } from "@/components/coachVoicePlayback";
import { PlanView } from "@/components/PlanView";
import { adaptPlanExercises, isAdaptiveMode, type AdaptiveMode } from "@/lib/adaptive";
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
  /** Profile workout streak — kept in sync with Home via PlanView.displayStreak */
  currentStreak?: number;
  onCompleteSet?: (entry: GuidedSetLog) => void | Promise<void>;
  onCompleteDay?: (dayNumber: number) => void;
  onStartWorkout?: (day: PlanDay) => void;
  coachPersona?: CoachPersona;
  onStartRecovery?: (session: ActiveWorkoutSession) => void;
  onRecoveryQuickComplete?: (group: SoreMuscleGroup) => Promise<void>;
  onRecoveryAnnounce?: (message: string) => void;
  equipment?: EquipmentOption;
  adaptiveMode?: AdaptiveMode;
  onAdaptiveModeChange?: (mode: AdaptiveMode) => void;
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
  adaptiveMode = "none",
  onAdaptiveModeChange,
  currentStreak = 0,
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
  const day = useMemo(() => {
    const base = resolvePlanDayForAthlete(selectedGoal, selectedLevel, selectedDay, equipment);
  const mode = isAdaptiveMode(adaptiveMode) ? adaptiveMode : "none";
    return {
      ...base,
      exercises: adaptPlanExercises(base.exercises, mode),
    };
  }, [adaptiveMode, equipment, selectedDay, selectedGoal, selectedLevel]);
  const stats = getPlanCompletionStats(plan, mergedCompletedDays);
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
    triggerHaptic("tick");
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
    <>
      <PlanView
        selectedGoal={selectedGoal}
        selectedLevel={selectedLevel}
        selectedLanguage={selectedLanguage}
        adaptiveMode={isAdaptiveMode(adaptiveMode) ? adaptiveMode : "none"}
        day={day}
        stats={stats}
        athleteStreak={currentStreak}
        completedDays={mergedCompletedDays}
        selectedDay={selectedDay}
        customizeOpen={customizeOpen}
        loggedSets={loggedSets}
        dayLocked={dayLocked}
        busySet={busySet}
        resolutionGoals={RESOLUTION_GOALS}
        athleteLevels={ATHLETE_LEVELS}
        onPickDay={pickPlanDay}
        onToggleCustomize={setCustomizeOpenTracked}
        onGoalChange={setSelectedGoal}
        onLevelChange={setSelectedLevel}
        onLanguageChange={setSelectedLanguage}
        onAdaptiveModeChange={(mode) => {
          if (onAdaptiveModeChange) onAdaptiveModeChange(mode);
        }}
        onStartWorkout={onStartWorkout}
        onLogSet={(exercise, setNumber) => void logSet(exercise, setNumber)}
        onRepeatDay={() => setRepeatingDay(day.dayNumber)}
        onStartRecovery={onStartRecovery}
        setKey={setKey}
      />
      {activeRest ? (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl border border-[#ea580c]/30 bg-[var(--accent-soft)] p-5 md:flex-row md:justify-between">
          <RestRing
            remaining={activeRestRemaining}
            progress={restProgress}
            paused={activeRest.paused}
          />
          <div className="flex-1">
            <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">Live rest timer</p>
            <p className="mt-1 text-lg font-semibold">After {activeRest.exerciseName}</p>
            <p className="mt-1 text-sm text-[#c5d0e0]">
              {activeRestRemaining > 0
                ? activeRest.paused
                  ? "Paused. Resume when you are ready."
                  : "Breathe. The next cue plays when rest hits zero."
                : "Rest complete. Time for the next set."}
            </p>
            {voiceStatus ? <p className="mt-2 text-xs text-[#ea580c]">{voiceStatus}</p> : null}
            {tapToSpeakText ? (
              <button
                type="button"
                onClick={() => void playVoiceCue(tapToSpeakText)}
                className="mt-2 min-h-[44px] w-full rounded-full border border-[#ea580c]/40 text-sm font-bold text-[#ea580c]"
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
              className="rounded-xl bg-[#ea580c] px-3 py-2 text-xs font-bold text-white"
            >
              Voice cue
            </button>
          </div>
        </div>
      ) : null}
    </>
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
      <text x="48" y="53" textAnchor="middle" fill="#f5f4f0" fontSize="18" fontWeight="700">
        {remaining}s
      </text>
    </svg>
  );
}

export default GuidedWorkoutMode;

import type { PlanDay, PrescribedExercise } from "@/lib/workoutPlans";
import { parseHoldOrReps } from "@/lib/workoutBuilder";
import type { LanguageCode } from "@/lib/types";
import type { SetSource } from "@/lib/retention";

export interface ActiveWorkoutExercise {
  id: string;
  name: string;
  targetSets: number;
  targetReps: number;
  targetHoldSeconds: number | null;
  restSec: number;
  cue?: string;
}

export interface ActiveWorkoutSession {
  title: string;
  exercises: ActiveWorkoutExercise[];
  languageCode: LanguageCode;
  logSource?: SetSource;
}

export type WorkoutPhase = "work" | "rest" | "complete";

export interface WorkoutProgress {
  exerciseIndex: number;
  setNumber: number;
}

export interface SessionTotals {
  totalSets: number;
  totalReps: number;
  totalXp: number;
}

export interface ActiveWorkoutMachineState {
  phase: WorkoutPhase;
  progress: WorkoutProgress;
  reps: number;
  restSecondsLeft: number;
  restEndsAtMs: number | null;
  restDuration: number;
  totals: SessionTotals;
  startedAtMs: number;
  streakAfter: number | null;
}

export const DEFAULT_REST_SEC = 60;
export const REST_PRESETS = [45, 60, 90, 120] as const;

function titleForPlanDay(day: PlanDay): string {
  const withoutDaySuffix = day.focusTitle.replace(/\s*·\s*Day\s*\d+\s*$/i, "").trim();
  return `Day ${day.dayNumber} · ${withoutDaySuffix}`;
}

export function formatActiveWorkoutTitle(title: string): string {
  const dayLead = title.match(/^(Day\s*\d+)\s*·\s*(.+)$/i);
  if (!dayLead) return title;
  const [, dayLabel, rest] = dayLead;
  if (new RegExp(`\\b${dayLabel.replace(/\s+/g, "\\s*")}\\b`, "i").test(rest)) {
    return `${dayLabel} · ${rest.replace(/\s*·\s*Day\s*\d+\s*$/i, "").trim()}`;
  }
  return title;
}

export function sessionFromPlanDay(day: PlanDay, languageCode: LanguageCode): ActiveWorkoutSession {
  return {
    title: titleForPlanDay(day),
    languageCode,
    logSource: "guided",
    exercises: day.exercises.map((exercise) => fromPrescribed(exercise)),
  };
}

export function sessionFromBuilderPlan(
  title: string,
  exercises: {
    name: string;
    sets: number;
    repsOrSeconds: string;
    restSec: number;
    cue: string;
  }[],
  languageCode: LanguageCode,
): ActiveWorkoutSession {
  return {
    title,
    languageCode,
    exercises: exercises.map((exercise) => {
      const parsed = parseHoldOrReps(exercise.repsOrSeconds);
      return {
        id: exercise.name,
        name: exercise.name,
        targetSets: exercise.sets,
        targetReps: parsed.reps,
        targetHoldSeconds: parsed.holdSeconds,
        restSec: exercise.restSec,
        cue: exercise.cue,
      };
    }),
  };
}

export function sessionFromScan(
  title: string,
  exercises: { name: string; sets: number; reps: number; notes?: string }[],
  languageCode: LanguageCode,
): ActiveWorkoutSession {
  return {
    title,
    languageCode,
    exercises: exercises.map((exercise) => ({
      id: exercise.name,
      name: exercise.name,
      targetSets: Math.max(1, exercise.sets),
      targetReps: Math.max(1, exercise.reps),
      targetHoldSeconds: null,
      restSec: DEFAULT_REST_SEC,
      cue: exercise.notes,
    })),
  };
}

function fromPrescribed(exercise: PrescribedExercise): ActiveWorkoutExercise {
  return {
    id: exercise.exerciseId,
    name: exercise.name,
    targetSets: exercise.sets,
    targetReps: exercise.targetReps ?? 0,
    targetHoldSeconds: exercise.targetHoldSeconds ?? null,
    restSec: exercise.restSeconds,
    cue: exercise.formCue,
  };
}

export function createWorkoutState(
  session: ActiveWorkoutSession,
  startedAtMs = Date.now(),
): ActiveWorkoutMachineState {
  const first = session.exercises[0];
  return {
    phase: "work",
    progress: { exerciseIndex: 0, setNumber: 1 },
    reps: targetRepsForExercise(first),
    restSecondsLeft: 0,
    restEndsAtMs: null,
    restDuration: first?.restSec ?? DEFAULT_REST_SEC,
    totals: { totalSets: 0, totalReps: 0, totalXp: 0 },
    startedAtMs,
    streakAfter: null,
  };
}

export function targetRepsForExercise(exercise: ActiveWorkoutExercise | undefined): number {
  if (!exercise) return 8;
  if (exercise.targetHoldSeconds) return exercise.targetHoldSeconds;
  return Math.max(1, exercise.targetReps || 8);
}

export function targetLabel(exercise: ActiveWorkoutExercise): string {
  if (exercise.targetHoldSeconds) return `${exercise.targetHoldSeconds}s hold`;
  return `${exercise.targetReps || 8} reps`;
}

export function currentExercise(
  session: ActiveWorkoutSession,
  state: ActiveWorkoutMachineState,
): ActiveWorkoutExercise | undefined {
  return session.exercises[state.progress.exerciseIndex];
}

export function isLastSetOfWorkout(
  session: ActiveWorkoutSession,
  state: ActiveWorkoutMachineState,
): boolean {
  const exercise = currentExercise(session, state);
  if (!exercise) return true;
  const onLastExercise = state.progress.exerciseIndex >= session.exercises.length - 1;
  return onLastExercise && state.progress.setNumber >= exercise.targetSets;
}

export function afterSetLogged(
  session: ActiveWorkoutSession,
  state: ActiveWorkoutMachineState,
  payload: { reps: number; xpEarned: number; streak?: number },
): ActiveWorkoutMachineState {
  const repsLogged = payload.reps;
  const nextTotals: SessionTotals = {
    totalSets: state.totals.totalSets + 1,
    totalReps: state.totals.totalReps + repsLogged,
    totalXp: state.totals.totalXp + payload.xpEarned,
  };
  const streakAfter = payload.streak ?? state.streakAfter;

  if (isLastSetOfWorkout(session, state)) {
    return {
      ...state,
      phase: "complete",
      totals: nextTotals,
      streakAfter,
      restSecondsLeft: 0,
      restEndsAtMs: null,
    };
  }

  const exercise = currentExercise(session, state);
  const restDuration = exercise?.restSec ?? DEFAULT_REST_SEC;
  const restEndsAtMs = Date.now() + restDuration * 1000;
  return {
    ...state,
    phase: "rest",
    totals: nextTotals,
    streakAfter,
    restDuration,
    restSecondsLeft: restDuration,
    restEndsAtMs,
  };
}

export function activeRestSecondsLeft(state: ActiveWorkoutMachineState): number {
  if (state.phase !== "rest" || state.restEndsAtMs == null) {
    return state.restSecondsLeft;
  }
  return Math.max(0, Math.ceil((state.restEndsAtMs - Date.now()) / 1000));
}

export function tickRest(state: ActiveWorkoutMachineState): ActiveWorkoutMachineState {
  if (state.phase !== "rest") return state;
  if (state.restEndsAtMs != null) {
    const restSecondsLeft = activeRestSecondsLeft(state);
    if (restSecondsLeft === state.restSecondsLeft) return state;
    return { ...state, restSecondsLeft };
  }
  if (state.restSecondsLeft <= 0) return state;
  return { ...state, restSecondsLeft: state.restSecondsLeft - 1 };
}

export function skipRest(
  session: ActiveWorkoutSession,
  state: ActiveWorkoutMachineState,
): ActiveWorkoutMachineState {
  return advanceAfterRest(session, { ...state, restSecondsLeft: 0 });
}

export function adjustRest(state: ActiveWorkoutMachineState, deltaSec: number): ActiveWorkoutMachineState {
  if (state.phase !== "rest") return state;
  const restSecondsLeft = Math.max(0, activeRestSecondsLeft(state) + deltaSec);
  return {
    ...state,
    restSecondsLeft,
    restEndsAtMs: Date.now() + restSecondsLeft * 1000,
    restDuration: Math.max(state.restDuration, restSecondsLeft),
  };
}

export function setRestPreset(state: ActiveWorkoutMachineState, seconds: number): ActiveWorkoutMachineState {
  if (state.phase !== "rest") return state;
  return {
    ...state,
    restDuration: seconds,
    restSecondsLeft: seconds,
    restEndsAtMs: Date.now() + seconds * 1000,
  };
}

export function advanceAfterRest(
  session: ActiveWorkoutSession,
  state: ActiveWorkoutMachineState,
): ActiveWorkoutMachineState {
  if (state.phase !== "rest") return state;
  const exercise = currentExercise(session, state);
  if (!exercise) {
    return { ...state, phase: "complete", restSecondsLeft: 0, restEndsAtMs: null };
  }

  let exerciseIndex = state.progress.exerciseIndex;
  let setNumber = state.progress.setNumber + 1;

  if (setNumber > exercise.targetSets) {
    exerciseIndex += 1;
    setNumber = 1;
  }

  if (exerciseIndex >= session.exercises.length) {
    return { ...state, phase: "complete", restSecondsLeft: 0, restEndsAtMs: null };
  }

  const nextExercise = session.exercises[exerciseIndex];
  return {
    ...state,
    phase: "work",
    progress: { exerciseIndex, setNumber },
    reps: targetRepsForExercise(nextExercise),
    restSecondsLeft: 0,
    restEndsAtMs: null,
    restDuration: nextExercise.restSec,
  };
}

export function buildSetCompleteCue(xpEarned: number, languageCode: LanguageCode): string {
  switch (languageCode) {
    case "hi-IN":
      return `Badiya set! Plus ${xpEarned} XP — saans lo, agla set strong.`;
    case "mr-IN":
      return `चांगला सेट! प्लस ${xpEarned} XP — श्वास घ्या, पुढचा सेट मजबूत.`;
    case "ta-IN":
      return `நல்ல செட்! பிளஸ் ${xpEarned} XP — மூச்சு எடுத்து, அடுத்த செட் வலுவாக.`;
    case "te-IN":
      return `బాగుంది! ప్లస్ ${xpEarned} XP — ఊపిరి తీసుకుని, తదుపరి సెట్ బలంగా.`;
    case "bn-IN":
      return `দারুণ সেট! প্লাস ${xpEarned} XP — শ্বাস নাও, পরের সেটটা শক্তিশালী.`;
    default:
      return `Strong set. Plus ${xpEarned} XP — breathe, recover, next one counts.`;
  }
}

export function buildHypeCue(
  exercise: ActiveWorkoutExercise,
  reps: number,
  languageCode: LanguageCode,
): string {
  const target = exercise.targetHoldSeconds ? `${reps}s ${exercise.name}` : `${reps} ${exercise.name}`;
  switch (languageCode) {
    case "hi-IN":
      return `Rest khatam! Agla set: ${target} — form tight rakho!`;
    case "mr-IN":
      return `विश्रांती संपली! पुढचा सेट: ${target} — फॉर्म टाइट ठेवा!`;
    case "ta-IN":
      return `ஓய்வு முடிந்தது! அடுத்த செட்: ${target} — form tight-ஆ வைத்துக்கொள்ளுங்கள்!`;
    case "te-IN":
      return `విశ్రాంతి పూర్తి! తదుపరి సెట్: ${target} — form tight గా ఉంచండి!`;
    case "bn-IN":
      return `বিশ্রাম শেষ! পরের সেট: ${target} — form টাইট রাখো!`;
    default:
      return `Rest over! Next up: ${target} — keep elbows tucked and ribs down!`;
  }
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function nextExerciseAfterRest(
  session: ActiveWorkoutSession,
  state: ActiveWorkoutMachineState,
): ActiveWorkoutExercise | null {
  const exercise = currentExercise(session, state);
  if (!exercise) return null;
  let exerciseIndex = state.progress.exerciseIndex;
  let setNumber = state.progress.setNumber + 1;
  if (setNumber > exercise.targetSets) {
    exerciseIndex += 1;
    setNumber = 1;
  }
  return session.exercises[exerciseIndex] ?? null;
}
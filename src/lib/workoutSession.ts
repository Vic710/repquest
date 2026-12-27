export type WorkoutSessionPhase = "active" | "resting" | "complete";

export interface WorkoutExerciseInput {
  id: string;
  name: string;
  targetSets: number;
  targetReps: number;
  targetHoldSeconds: number | null;
  restSec?: number;
}

export interface FlatWorkoutSet {
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  setsInExercise: number;
  exerciseIndex: number;
  targetReps: number;
  targetHoldSeconds: number | null;
  restSec: number;
}

export interface WorkoutSession {
  defaultRestSec: number;
  flat: FlatWorkoutSet[];
  setIndex: number;
  phase: WorkoutSessionPhase;
  restRemainingSec: number;
  restEndsAtMs: number | null;
  entryValue: number;
  completedSets: number;
  totalReps: number;
  totalXp: number;
  prsHit: number;
  startedAtMs: number;
}

export interface SessionProgress {
  completedSets: number;
  totalSets: number;
  pct: number;
  totalReps: number;
  totalXp: number;
  prsHit: number;
}

export interface CompleteSetOptions {
  xpEarned?: number;
  isPr?: boolean;
}

function buildFlat(
  exercises: WorkoutExerciseInput[],
  defaultRestSec: number,
): FlatWorkoutSet[] {
  const flat: FlatWorkoutSet[] = [];
  exercises.forEach((exercise, exerciseIndex) => {
    const sets = Math.max(1, exercise.targetSets);
    const restSec = exercise.restSec ?? defaultRestSec;
    for (let setNumber = 1; setNumber <= sets; setNumber += 1) {
      flat.push({
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        setNumber,
        setsInExercise: sets,
        exerciseIndex,
        targetReps: Math.max(0, exercise.targetReps),
        targetHoldSeconds: exercise.targetHoldSeconds,
        restSec,
      });
    }
  });
  return flat;
}

export function defaultEntryForSet(set: FlatWorkoutSet | undefined): number {
  if (!set) return 8;
  if (set.targetHoldSeconds) return Math.max(1, set.targetHoldSeconds);
  return Math.max(1, set.targetReps || 8);
}

export function targetLabelForSet(set: FlatWorkoutSet | undefined): string {
  if (!set) return "—";
  if (set.targetHoldSeconds) return `${set.targetHoldSeconds}s hold`;
  return `${set.targetReps || 8} reps`;
}

export function currentFlatSet(session: WorkoutSession): FlatWorkoutSet | undefined {
  if (session.phase === "complete") return undefined;
  return session.flat[session.setIndex];
}

export function createWorkoutSession(
  exercises: WorkoutExerciseInput[],
  defaultRestSec = 90,
  startedAtMs = Date.now(),
): WorkoutSession {
  const flat = buildFlat(exercises, defaultRestSec);
  const first = flat[0];
  return {
    defaultRestSec,
    flat,
    setIndex: 0,
    phase: flat.length === 0 ? "complete" : "active",
    restRemainingSec: 0,
    restEndsAtMs: null,
    entryValue: defaultEntryForSet(first),
    completedSets: 0,
    totalReps: 0,
    totalXp: 0,
    prsHit: 0,
    startedAtMs,
  };
}

export function getSessionProgress(session: WorkoutSession): SessionProgress {
  const totalSets = session.flat.length;
  const completedSets = session.completedSets;
  return {
    completedSets,
    totalSets,
    pct: totalSets === 0 ? 100 : Math.round((completedSets / totalSets) * 100),
    totalReps: session.totalReps,
    totalXp: session.totalXp,
    prsHit: session.prsHit,
  };
}

export function withSyncedRest(session: WorkoutSession): WorkoutSession {
  if (session.phase !== "resting" || session.restEndsAtMs == null) {
    return session;
  }
  const restRemainingSec = Math.max(
    0,
    Math.ceil((session.restEndsAtMs - Date.now()) / 1000),
  );
  if (restRemainingSec === session.restRemainingSec) return session;
  return { ...session, restRemainingSec };
}

export function restSecondsRemaining(session: WorkoutSession): number {
  return withSyncedRest(session).restRemainingSec;
}

export function setEntryValue(session: WorkoutSession, value: number): WorkoutSession {
  if (session.phase !== "active") return session;
  return { ...session, entryValue: Math.max(1, value) };
}

export function adjustEntryValue(session: WorkoutSession, delta: number): WorkoutSession {
  return setEntryValue(session, session.entryValue + delta);
}

export function completeCurrentSet(
  session: WorkoutSession,
  actualReps: number,
  options?: CompleteSetOptions,
): WorkoutSession {
  if (session.phase !== "active") return session;
  const current = currentFlatSet(session);
  if (!current) {
    return { ...session, phase: "complete" };
  }

  const repsLogged = Math.max(0, actualReps);
  const xpEarned = options?.xpEarned ?? 0;
  const nextCompleted = session.completedSets + 1;
  const nextIndex = session.setIndex + 1;
  const nextTotals = {
    completedSets: nextCompleted,
    totalReps: session.totalReps + repsLogged,
    totalXp: session.totalXp + xpEarned,
    prsHit: session.prsHit + (options?.isPr ? 1 : 0),
  };

  if (nextIndex >= session.flat.length) {
    return {
      ...session,
      ...nextTotals,
      setIndex: nextIndex,
      phase: "complete",
      restRemainingSec: 0,
      restEndsAtMs: null,
    };
  }

  const restSec = current.restSec;
  const restEndsAtMs = Date.now() + restSec * 1000;
  return {
    ...session,
    ...nextTotals,
    setIndex: nextIndex,
    phase: "resting",
    restRemainingSec: restSec,
    restEndsAtMs,
    entryValue: defaultEntryForSet(session.flat[nextIndex]),
  };
}

export function skipCurrentExercise(session: WorkoutSession): WorkoutSession {
  if (session.phase === "complete") return session;
  const current = currentFlatSet(session);
  if (!current) return session;

  let nextIndex = session.setIndex;
  while (
    nextIndex < session.flat.length &&
    session.flat[nextIndex]?.exerciseId === current.exerciseId
  ) {
    nextIndex += 1;
  }

  if (nextIndex >= session.flat.length) {
    return {
      ...session,
      setIndex: nextIndex,
      phase: "complete",
      restRemainingSec: 0,
      restEndsAtMs: null,
    };
  }

  return {
    ...session,
    setIndex: nextIndex,
    phase: "active",
    restRemainingSec: 0,
    restEndsAtMs: null,
    entryValue: defaultEntryForSet(session.flat[nextIndex]),
  };
}

export function adjustRestTimer(session: WorkoutSession, deltaSec: number): WorkoutSession {
  if (session.phase !== "resting") return session;
  const currentLeft = restSecondsRemaining(session);
  const next = Math.max(0, currentLeft + deltaSec);
  return {
    ...session,
    restRemainingSec: next,
    restEndsAtMs: Date.now() + next * 1000,
  };
}

export function setRestDuration(session: WorkoutSession, seconds: number): WorkoutSession {
  if (session.phase !== "resting") return session;
  const next = Math.max(0, Math.round(seconds));
  return {
    ...session,
    restRemainingSec: next,
    restEndsAtMs: Date.now() + next * 1000,
  };
}

export function tickRestTimer(session: WorkoutSession): WorkoutSession {
  if (session.phase !== "resting") return session;
  if (session.restEndsAtMs != null) {
    return withSyncedRest(session);
  }
  if (session.restRemainingSec <= 0) return session;
  const next = Math.max(0, session.restRemainingSec - 1);
  return {
    ...session,
    restRemainingSec: next,
    restEndsAtMs: Date.now() + next * 1000,
  };
}

function advanceToActiveSet(session: WorkoutSession): WorkoutSession {
  if (session.setIndex >= session.flat.length) {
    return { ...session, phase: "complete", restRemainingSec: 0, restEndsAtMs: null };
  }
  const next = session.flat[session.setIndex];
  return {
    ...session,
    phase: "active",
    restRemainingSec: 0,
    restEndsAtMs: null,
    entryValue: defaultEntryForSet(next),
  };
}

export function skipRest(session: WorkoutSession): WorkoutSession {
  if (session.phase !== "resting") return session;
  return advanceToActiveSet(session);
}

export function finishRest(session: WorkoutSession): WorkoutSession {
  if (session.phase !== "resting") return session;
  if (session.restRemainingSec > 0) return session;
  return advanceToActiveSet(session);
}

export function nextUpLabel(session: WorkoutSession): string | null {
  const upcoming = session.flat[session.setIndex];
  if (!upcoming) return null;
  return `Set ${upcoming.setNumber} of ${upcoming.setsInExercise} · ${upcoming.exerciseName}`;
}

export function progressHeader(session: WorkoutSession): {
  exerciseIndex: number;
  exerciseCount: number;
  setNumber: number;
  setsInExercise: number;
} {
  const current = currentFlatSet(session);
  const exerciseCount = new Set(session.flat.map((row) => row.exerciseId)).size;
  if (!current) {
    return {
      exerciseIndex: exerciseCount,
      exerciseCount,
      setNumber: 0,
      setsInExercise: 0,
    };
  }
  return {
    exerciseIndex: current.exerciseIndex + 1,
    exerciseCount,
    setNumber: current.setNumber,
    setsInExercise: current.setsInExercise,
  };
}
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { WorkoutSession } from "@/lib/workoutSession";

export const PAUSED_WORKOUT_STORAGE_KEY = "rq_paused_workout_v1";
const MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface PausedWorkoutSnapshot {
  session: ActiveWorkoutSession;
  workout: WorkoutSession;
  exerciseIndex: number;
  setIndex: number;
  completedSets: number;
  restEndsAt: number | null;
  savedAt: number;
}

function sessionFingerprint(session: ActiveWorkoutSession): string {
  const ids = session.exercises.map((e) => `${e.id}:${e.targetSets}`).join("|");
  return `${session.title}::${ids}`;
}

export function buildPausedSnapshot(
  session: ActiveWorkoutSession,
  workout: WorkoutSession,
): PausedWorkoutSnapshot {
  const current = workout.flat[workout.setIndex];
  return {
    session,
    workout,
    exerciseIndex: current?.exerciseIndex ?? 0,
    setIndex: workout.setIndex,
    completedSets: workout.completedSets,
    restEndsAt: workout.restEndsAtMs ?? null,
    savedAt: Date.now(),
  };
}

export function savePausedWorkout(snapshot: PausedWorkoutSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAUSED_WORKOUT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    /* quota */
  }
}

export function loadPausedWorkout(
  forSession?: ActiveWorkoutSession,
): PausedWorkoutSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PAUSED_WORKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PausedWorkoutSnapshot;
    if (!parsed?.workout?.flat || !parsed.session) return null;
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      clearPausedWorkout();
      return null;
    }
    if (forSession && sessionFingerprint(forSession) !== sessionFingerprint(parsed.session)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPausedWorkout(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PAUSED_WORKOUT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function hydratePausedWorkoutBundle(): {
  session: ActiveWorkoutSession;
  workout: WorkoutSession;
} | null {
  const snapshot = loadPausedWorkout();
  if (!snapshot?.session?.exercises?.length || !snapshot.workout) return null;
  return { session: snapshot.session, workout: snapshot.workout };
}
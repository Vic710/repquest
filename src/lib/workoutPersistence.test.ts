import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { createWorkoutSession } from "@/lib/workoutSession";
import {
  PAUSED_WORKOUT_STORAGE_KEY,
  buildPausedSnapshot,
  clearPausedWorkout,
  hydratePausedWorkoutBundle,
  loadPausedWorkout,
  savePausedWorkout,
} from "@/lib/workoutPersistence";

const session: ActiveWorkoutSession = {
  title: "Day 1",
  languageCode: "en-IN",
  exercises: [
    {
      id: "pull-ups",
      name: "Pull-Ups",
      targetSets: 2,
      targetReps: 5,
      targetHoldSeconds: null,
      restSec: 60,
    },
  ],
};

const exercises = session.exercises.map((e) => ({
  id: e.id,
  name: e.name,
  targetSets: e.targetSets,
  targetReps: e.targetReps,
  targetHoldSeconds: e.targetHoldSeconds,
  restSec: e.restSec,
}));

describe("workoutPersistence", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    storage.clear();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("saves, loads, and clears paused workouts", () => {
    const workout = createWorkoutSession(exercises, 60);
    const snapshot = buildPausedSnapshot(session, workout);
    savePausedWorkout(snapshot);
    expect(storage.has(PAUSED_WORKOUT_STORAGE_KEY)).toBe(true);

    const loaded = loadPausedWorkout(session);
    expect(loaded?.setIndex).toBe(0);
    expect(loaded?.completedSets).toBe(0);

    clearPausedWorkout();
    expect(loadPausedWorkout(session)).toBeNull();
  });

  it("hydrates a resume bundle without requiring a session fingerprint", () => {
    const workout = createWorkoutSession(exercises, 60);
    savePausedWorkout(buildPausedSnapshot(session, workout));
    const bundle = hydratePausedWorkoutBundle();
    expect(bundle?.session.title).toBe("Day 1");
    expect(bundle?.workout.flat.length).toBeGreaterThan(0);
  });

  it("expires snapshots older than 12 hours", () => {
    const workout = createWorkoutSession(exercises, 60);
    const snapshot = buildPausedSnapshot(session, workout);
    snapshot.savedAt = Date.now() - 13 * 60 * 60 * 1000;
    savePausedWorkout(snapshot);
    expect(loadPausedWorkout(session)).toBeNull();
  });
});
import { describe, expect, it } from "vitest";
import {
  adjustRestTimer,
  completeCurrentSet,
  createWorkoutSession,
  finishRest,
  getSessionProgress,
  skipCurrentExercise,
  skipRest,
  tickRestTimer,
} from "@/lib/workoutSession";

const plan = [
  {
    id: "pull-ups",
    name: "Pull-Ups",
    targetSets: 2,
    targetReps: 8,
    targetHoldSeconds: null,
    restSec: 90,
  },
  {
    id: "push-standard",
    name: "Push-Ups",
    targetSets: 1,
    targetReps: 12,
    targetHoldSeconds: null,
    restSec: 60,
  },
];

describe("workoutSession", () => {
  it("creates a flattened session with defaults", () => {
    const session = createWorkoutSession(plan, 90, 1000);
    expect(session.flat).toHaveLength(3);
    expect(session.phase).toBe("active");
    expect(session.entryValue).toBe(8);
    expect(getSessionProgress(session).totalSets).toBe(3);
  });

  it("completes a set and enters rest", () => {
    let session = createWorkoutSession(plan);
    session = completeCurrentSet(session, 8, { xpEarned: 40 });
    expect(session.phase).toBe("resting");
    expect(session.restRemainingSec).toBe(90);
    expect(session.completedSets).toBe(1);
    expect(getSessionProgress(session).pct).toBe(33);
  });

  it("adjusts rest and skips to the next active set", () => {
    let session = createWorkoutSession(plan);
    session = completeCurrentSet(session, 8, { xpEarned: 10 });
    session = adjustRestTimer(session, 15);
    expect(session.restRemainingSec).toBe(105);
    session = skipRest(session);
    expect(session.phase).toBe("active");
    expect(session.setIndex).toBe(1);
    expect(session.flat[1]?.setNumber).toBe(2);
  });

  it("finishes rest when the timer hits zero", () => {
    let session = createWorkoutSession(plan);
    session = completeCurrentSet(session, 8);
    session = {
      ...session,
      restRemainingSec: 1,
      restEndsAtMs: Date.now() + 1000,
    };
    session = tickRestTimer(session);
    expect(session.restRemainingSec).toBeLessThanOrEqual(1);
    session = { ...session, restRemainingSec: 0, restEndsAtMs: Date.now() };
    session = finishRest(session);
    expect(session.phase).toBe("active");
  });

  it("skips remaining sets on the current exercise", () => {
    let session = createWorkoutSession(plan);
    session = skipCurrentExercise(session);
    expect(session.phase).toBe("active");
    expect(session.flat[session.setIndex]?.exerciseName).toBe("Push-Ups");
  });

  it("marks the workout complete after the final set", () => {
    let session = createWorkoutSession(plan);
    session = completeCurrentSet(session, 8, { xpEarned: 20, isPr: true });
    session = skipRest(session);
    session = completeCurrentSet(session, 7, { xpEarned: 18 });
    session = skipRest(session);
    session = completeCurrentSet(session, 12, { xpEarned: 25, isPr: true });
    expect(session.phase).toBe("complete");
    const progress = getSessionProgress(session);
    expect(progress.completedSets).toBe(3);
    expect(progress.totalReps).toBe(27);
    expect(progress.totalXp).toBe(63);
    expect(progress.prsHit).toBe(2);
    expect(progress.pct).toBe(100);
  });
});
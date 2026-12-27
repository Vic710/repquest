import { describe, expect, it } from "vitest";
import {
  advanceAfterRest,
  afterSetLogged,
  createWorkoutState,
  sessionFromScan,
  setRestPreset,
  tickRest,
  type ActiveWorkoutSession,
} from "@/lib/activeWorkout";

function demoSession(): ActiveWorkoutSession {
  return sessionFromScan(
    "Test session",
    [
      { name: "Pull-Ups", sets: 2, reps: 8 },
      { name: "Push-Ups", sets: 1, reps: 12 },
    ],
    "en-IN",
  );
}

describe("activeWorkout state machine", () => {
  it("enters rest after a non-final set", () => {
    const session = demoSession();
    let state = createWorkoutState(session, 1_000);
    state = afterSetLogged(session, state, { reps: 8, xpEarned: 40 });
    expect(state.phase).toBe("rest");
    expect(state.restSecondsLeft).toBe(60);
    expect(state.totals.totalSets).toBe(1);
    expect(state.totals.totalXp).toBe(40);
  });

  it("ticks rest down and advances to the next set", () => {
    const session = demoSession();
    let state = createWorkoutState(session, 1_000);
    state = afterSetLogged(session, state, { reps: 8, xpEarned: 40 });
    state = { ...state, restSecondsLeft: 1, restEndsAtMs: Date.now() + 1000 };
    state = tickRest(state);
    expect(state.restSecondsLeft).toBeLessThanOrEqual(1);
    state = { ...state, restSecondsLeft: 0, restEndsAtMs: Date.now() };
    state = advanceAfterRest(session, state);
    expect(state.phase).toBe("work");
    expect(state.progress).toEqual({ exerciseIndex: 0, setNumber: 2 });
  });

  it("completes workout on the final set and totals reps", () => {
    const session = demoSession();
    let state = createWorkoutState(session, 1_000);
    state = afterSetLogged(session, state, { reps: 8, xpEarned: 40 });
    state = advanceAfterRest(session, { ...state, restSecondsLeft: 0 });
    state = afterSetLogged(session, state, { reps: 7, xpEarned: 35 });
    state = advanceAfterRest(session, { ...state, restSecondsLeft: 0 });
    state = afterSetLogged(session, state, { reps: 12, xpEarned: 30 });
    expect(state.phase).toBe("complete");
    expect(state.totals).toEqual({ totalSets: 3, totalReps: 27, totalXp: 105 });
  });

  it("applies rest presets during rest", () => {
    const session = demoSession();
    let state = createWorkoutState(session, 1_000);
    state = afterSetLogged(session, state, { reps: 8, xpEarned: 10 });
    state = setRestPreset(state, 90);
    expect(state.restSecondsLeft).toBe(90);
    expect(state.restDuration).toBe(90);
  });
});
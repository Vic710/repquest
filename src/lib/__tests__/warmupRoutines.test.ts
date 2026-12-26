import { describe, expect, it } from "vitest";
import {
  WARMUP_ROUTINES,
  clampMoveIndex,
  flattenWarmupMoves,
  getWarmupRoutine,
  nextMove,
  progressRatio,
  routineDurationSec,
} from "@/lib/warmupRoutines";

describe("warmup routines", () => {
  it("ships three ~3-minute research-backed routines with the required moves", () => {
    expect(WARMUP_ROUTINES.map((routine) => routine.id)).toEqual([
      "push-wrist",
      "pull-scapular",
      "legs-core",
    ]);

    const push = getWarmupRoutine("push-wrist");
    expect(push.moves.map((move) => move.name)).toEqual([
      "Wrist circles",
      "Tabletop leans",
      "Scapular push-ups",
      "Shoulder dislocates",
    ]);

    const pull = getWarmupRoutine("pull-scapular");
    expect(pull.moves.map((move) => move.name)).toEqual([
      "Dead hang",
      "Scapular pull-ups",
      "Band or towel pull-aparts",
      "Thoracic rotations",
    ]);

    const legs = getWarmupRoutine("legs-core");
    expect(legs.moves.map((move) => move.name)).toEqual([
      "Hip circles",
      "Deep squat pry",
      "World's greatest stretch",
      "Hollow body activation",
    ]);

    for (const routine of WARMUP_ROUTINES) {
      const duration = routineDurationSec(routine);
      expect(duration).toBeGreaterThanOrEqual(170);
      expect(duration).toBeLessThanOrEqual(190);
      expect(routine.moves.every((move) => move.cue.length > 20)).toBe(true);
      expect(routine.moves.every((move) => move.spokenCue.length <= 400)).toBe(true);
    }
  });

  it("returns the next move and clamps indexes", () => {
    const routine = getWarmupRoutine("push-wrist");
    expect(nextMove(routine, 0)?.name).toBe("Tabletop leans");
    expect(nextMove(routine, 3)).toBeNull();
    expect(clampMoveIndex(routine, -2)).toBe(0);
    expect(clampMoveIndex(routine, 99)).toBe(3);
    expect(flattenWarmupMoves(routine)).toHaveLength(4);
  });

  it("clamps progress between 0 and 1", () => {
    expect(progressRatio(0, 40)).toBe(0);
    expect(progressRatio(20, 40)).toBe(0.5);
    expect(progressRatio(80, 40)).toBe(1);
    expect(progressRatio(-4, 40)).toBe(0);
    expect(progressRatio(10, 0)).toBe(0);
  });
});

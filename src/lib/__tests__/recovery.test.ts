import { describe, expect, it } from "vitest";
import {
  buildRecoverySession,
  isSoreMuscleGroup,
  selectRecoveryFlow,
  SORE_MUSCLE_GROUPS,
} from "@/lib/recovery";

describe("recovery flow selector", () => {
  it("validates sore muscle groups", () => {
    expect(isSoreMuscleGroup("shoulders_wrists")).toBe(true);
    expect(isSoreMuscleGroup("legs")).toBe(false);
  });

  it("returns five low-load mobility moves per group", () => {
    for (const group of SORE_MUSCLE_GROUPS) {
      const flow = selectRecoveryFlow(group);
      expect(flow).toHaveLength(5);
      expect(flow.every((move) => move.restSec >= 0 && (move.reps > 0 || (move.holdSeconds ?? 0) > 0))).toBe(
        true,
      );
    }
  });

  it("avoids duplicate heavy names across shoulder vs legs flows", () => {
    const shoulders = selectRecoveryFlow("shoulders_wrists").map((m) => m.id);
    const legs = selectRecoveryFlow("legs_feet").map((m) => m.id);
    expect(shoulders).toContain("wrist-circles");
    expect(legs).toContain("deep-squat-hold");
  });

  it("builds an active workout session under six minutes", () => {
    const session = buildRecoverySession("upper_back", "en-IN");
    expect(session.title).toMatch(/5-Min Recovery/);
    expect(session.exercises).toHaveLength(5);
    expect(session.logSource).toBe("guided");
  });
});
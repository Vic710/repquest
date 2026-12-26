import { describe, expect, it } from "vitest";
import {
  canonicalXpEarned,
  computeXpEarned,
  heatmapDays,
  isPersonalRecord,
  nextStreak,
} from "@/lib/retention";

describe("retention calculations", () => {
  it("awards node XP per set", () => {
    expect(
      computeXpEarned({
        reps: 8,
        sets: 1,
        holdSeconds: null,
        matchedNodeId: "pull-ups",
      }),
    ).toBe(80);
  });

  it("uses the persisted SQLite XP for the dashboard badge", () => {
    expect(canonicalXpEarned(80, 10)).toBe(80);
    expect(canonicalXpEarned(null, 10)).toBe(10);
  });

  it("detects a new rep PR and ignores a lower follow-up", () => {
    expect(isPersonalRecord([], { reps: 8, holdSeconds: null })).toBe(true);
    expect(
      isPersonalRecord([{ reps: 8, holdSeconds: null }], {
        reps: 10,
        holdSeconds: null,
      }),
    ).toBe(true);
    expect(
      isPersonalRecord([{ reps: 10, holdSeconds: null }], {
        reps: 6,
        holdSeconds: null,
      }),
    ).toBe(false);
  });

  it("starts the streak at 1 after the first set of a fresh profile", () => {
    expect(
      nextStreak({
        currentStreak: 0,
        longestStreak: 0,
        streakFreezes: 0,
        lastWorkoutDate: null,
        today: "2026-12-26",
      }),
    ).toEqual({
      currentStreak: 1,
      longestStreak: 1,
      streakFreezes: 0,
      usedFreeze: false,
    });
  });

  it("continues a streak on consecutive days and spends a freeze after a gap", () => {
    expect(
      nextStreak({
        currentStreak: 3,
        longestStreak: 3,
        streakFreezes: 0,
        lastWorkoutDate: "2026-12-25",
        today: "2026-12-26",
      }).currentStreak,
    ).toBe(4);

    const frozen = nextStreak({
      currentStreak: 3,
      longestStreak: 5,
      streakFreezes: 1,
      lastWorkoutDate: "2026-12-23",
      today: "2026-12-26",
    });
    expect(frozen.currentStreak).toBe(4);
    expect(frozen.streakFreezes).toBe(0);
    expect(frozen.usedFreeze).toBe(true);

    expect(
      nextStreak({
        currentStreak: 3,
        longestStreak: 5,
        streakFreezes: 0,
        lastWorkoutDate: "2026-12-23",
        today: "2026-12-26",
      }).currentStreak,
    ).toBe(1);
  });

  it("builds a 30-day heatmap with empty days filled", () => {
    const days = heatmapDays(
      [{ loggedAt: "2026-12-26T10:00:00.000Z", sets: 2, xpEarned: 80 }],
      "2026-12-26",
    );
    expect(days).toHaveLength(30);
    expect(days.at(-1)).toEqual({ date: "2026-12-26", sets: 2, xp: 80 });
    expect(days[0]?.sets).toBe(0);
  });
});

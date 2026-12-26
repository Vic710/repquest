import { describe, expect, it } from "vitest";
import {
  celebrationTriggers,
  nextBestAction,
  nextRankProgress,
  streakFromWorkoutDays,
} from "@/lib/habit";

describe("habit cues", () => {
  it("asks for a no-zero-day set, then remaining quest sets, then locks the streak", () => {
    expect(nextBestAction(0, 3).kind).toBe("no_zero");
    expect(nextBestAction(0, 3).quickWinLabel).toBe("Quick Win: 10 Push-Ups");
    expect(nextBestAction(1, 3).message).toContain("2 more sets");
    expect(nextBestAction(3, 3).kind).toBe("complete");
  });

  it("reports XP remaining to the next rank", () => {
    const progress = nextRankProgress(980);
    expect(progress.remaining).toBe(220);
    expect(progress.nextRank).toBe("Bronze Striker");
    expect(progress.label).toBe("220 XP to Bronze Striker");
    expect(nextRankProgress(4800).label).toBe("MAX RANK REACHED");
  });

  it("fires celebration triggers for PR, quest, skill, and rank", () => {
    expect(
      celebrationTriggers({
        isNewPR: true,
        questCompleted: true,
        skillUnlocked: false,
        rankedUp: true,
      }),
    ).toEqual(["pr", "quest", "rank"]);
  });

  it("rebuilds the current streak from remaining workout days", () => {
    expect(streakFromWorkoutDays(["2026-12-24", "2026-12-25", "2026-12-26"], "2026-12-26")).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });
    expect(streakFromWorkoutDays(["2026-12-20"], "2026-12-26").currentStreak).toBe(0);
    expect(streakFromWorkoutDays([], "2026-12-26")).toEqual({
      currentStreak: 0,
      longestStreak: 0,
    });
  });
});

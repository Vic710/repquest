import { describe, expect, it } from "vitest";
import { DEFAULT_PLAYER, applySetLog, levelFromXp, rankTitle } from "@/lib/progress";
import type { CoachSetResult } from "@/lib/types";

const sample: CoachSetResult = {
  kind: "set",
  exercise: "Clean Pull-Ups",
  reps: 8,
  sets: 1,
  holdSeconds: null,
  xpEarned: 80,
  questDelta: 1,
  formNote: "Last reps kipped.",
  coachCue: "Reset to a dead hang.",
  unlockedNext: false,
  matchedNodeId: "pull-ups",
  latencyMs: 200,
  modelUsed: "sarvam-105b-conversations",
  ragNodeIds: ["pull-ups"],
};

describe("progress", () => {
  it("starts at Iron Initiate around level 3", () => {
    expect(levelFromXp(DEFAULT_PLAYER.xp)).toBe(3);
    expect(rankTitle(3)).toBe("Iron Initiate");
    expect(DEFAULT_PLAYER.streak).toBe(0);
  });

  it("adds XP and a logged set", () => {
    const next = applySetLog(DEFAULT_PLAYER, sample, "8 pull ups");
    expect(next.xp).toBe(DEFAULT_PLAYER.xp + 80);
    expect(next.loggedSets).toHaveLength(1);
    expect(next.streak).toBe(1);
  });
});

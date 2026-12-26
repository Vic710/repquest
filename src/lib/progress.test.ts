import { describe, expect, it } from "vitest";
import {
  DEFAULT_PLAYER,
  applySetLog,
  buildExercisePrBoard,
  formatExercisePrDetail,
  formatRecentWorkoutLogTime,
  levelFromXp,
  rankTitle,
  sevenDayConsistencyVolume,
} from "@/lib/progress";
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

  it("builds seven-day volume bars and per-exercise PR board", () => {
    const today = "2026-12-26";
    const bars = sevenDayConsistencyVolume(
      [
        {
          loggedAt: `${today}T10:00:00.000Z`,
          exerciseName: "Pull-Ups",
          reps: 8,
          sets: 2,
        },
        {
          loggedAt: "2026-12-25T10:00:00.000Z",
          exerciseName: "Push-Ups",
          reps: 10,
          sets: 1,
        },
      ],
      today,
    );
    expect(bars).toHaveLength(7);
    expect(bars.at(-1)?.repVolume).toBe(16);
    expect(bars.at(-2)?.repVolume).toBe(10);
    expect(bars.at(-3)?.active).toBe(false);

    const board = buildExercisePrBoard([
      {
        loggedAt: `${today}T10:00:00.000Z`,
        exerciseName: "Pull-Ups",
        reps: 8,
        sets: 2,
      },
      {
        loggedAt: `${today}T11:00:00.000Z`,
        exerciseName: "Pull-Ups",
        reps: 10,
        sets: 1,
      },
    ]);
    expect(board[0]?.exerciseName).toBe("Pull-Ups");
    expect(board[0]?.bestSetReps).toBe(10);
    expect(board[0]?.lifetimeReps).toBe(26);
    expect(board[0]?.sessionCount).toBe(2);
    expect(board[0]?.verifiedCount).toBe(0);
    expect(board[0]?.bestFormScore).toBe(0);
  });

  it("tracks verified counts and best form score on the PR board", () => {
    const board = buildExercisePrBoard([
      {
        loggedAt: "2026-12-26T10:00:00.000Z",
        exerciseName: "Push-Up",
        reps: 10,
        sets: 1,
        verified: true,
        formScore: 88,
      },
      {
        loggedAt: "2026-12-26T11:00:00.000Z",
        exerciseName: "Push-Up",
        reps: 8,
        sets: 1,
        verified: true,
        formScore: 92,
      },
    ]);
    expect(board[0]?.verifiedCount).toBe(2);
    expect(board[0]?.bestFormScore).toBe(92);
  });

  it("formats hold-only PR detail without zero lifetime reps noise", () => {
    const board = buildExercisePrBoard([
      {
        loggedAt: "2026-12-26T10:00:00.000Z",
        exerciseName: "Active Dead Hang",
        reps: 0,
        sets: 1,
        holdSeconds: 15,
      },
    ]);
    expect(board[0]?.lifetimeReps).toBe(0);
    expect(board[0]?.lifetimeHoldSeconds).toBe(15);
    expect(formatExercisePrDetail(board[0]!)).toBe("15s total hold · 1 set logged");
  });

  it("formats recent workout log times in local timezone", () => {
    const label = formatRecentWorkoutLogTime("2026-12-26T15:48:00.000Z");
    const expected = new Date("2026-12-26T15:48:00.000Z").toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
    expect(label).toContain(expected);
  });
});

import { describe, expect, it } from "vitest";
import { summarizeLeaderboardForHome } from "@/lib/leaderboardHome";
import type { PublicLeaderboardEntry } from "@/lib/leaderboard";

function row(
  partial: Partial<PublicLeaderboardEntry> & { id: string; handle: string; xp: number },
): PublicLeaderboardEntry {
  return {
    rankTitle: "Iron Initiate",
    streakDays: 1,
    verifiedSets: 0,
    topPrLabel: "Pull-Ups · 5 reps",
    proofUrl: null,
    updatedAt: "2026-01-01T00:00:00.000Z",
    isCurrentUser: false,
    ...partial,
  };
}

describe("leaderboardHome", () => {
  it("computes rank gap and shows the viewer when outside the top 3", () => {
    const entries = [
      row({ id: "1", handle: "Gold", xp: 500 }),
      row({ id: "2", handle: "Silver", xp: 400 }),
      row({ id: "3", handle: "Bronze", xp: 300 }),
      row({ id: "4", handle: "You", xp: 240, isCurrentUser: true }),
    ];
    const summary = summarizeLeaderboardForHome(entries);
    expect(summary.rank).toBe(4);
    expect(summary.totalAthletes).toBe(4);
    expect(summary.rival?.handle).toBe("Bronze");
    expect(summary.xpToPass).toBe(61);
    expect(summary.displayRows).toHaveLength(4);
    expect(summary.displayRows.at(-1)?.entry.handle).toBe("You");
  });
});
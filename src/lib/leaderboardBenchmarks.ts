import type { LeaderboardEntry } from "@/lib/leaderboard";

/** Demo athletes when the DB leaderboard is empty (fresh containers / judges). */
export function benchmarkLeaderboardEntries(now = new Date().toISOString()): LeaderboardEntry[] {
  return [
    {
      id: "bench-arjun",
      userId: "bench:arjun",
      handle: "Arjun_Mumbai",
      xp: 4280,
      rankTitle: "Elite",
      streakDays: 21,
      verifiedSets: 14,
      topPrLabel: "Pull-Ups · 12 reps",
      proofUrl: null,
      updatedAt: now,
    },
    {
      id: "bench-priya",
      userId: "bench:priya",
      handle: "Priya_BLR",
      xp: 3910,
      rankTitle: "Veteran",
      streakDays: 18,
      verifiedSets: 9,
      topPrLabel: "Push-Ups · 50 reps",
      proofUrl: null,
      updatedAt: now,
    },
    {
      id: "bench-rohan",
      userId: "bench:rohan",
      handle: "Rohan_Pune",
      xp: 3650,
      rankTitle: "Veteran",
      streakDays: 12,
      verifiedSets: 6,
      topPrLabel: "Handstand · 22s",
      proofUrl: null,
      updatedAt: now,
    },
    {
      id: "bench-meera",
      userId: "bench:meera",
      handle: "Meera_Chennai",
      xp: 3420,
      rankTitle: "Athlete",
      streakDays: 9,
      verifiedSets: 4,
      topPrLabel: "Dips · 15 reps",
      proofUrl: null,
      updatedAt: now,
    },
  ];
}
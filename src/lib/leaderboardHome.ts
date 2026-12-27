import type { PublicLeaderboardEntry } from "@/lib/leaderboard";

export type LeaderboardHomeSummary = {
  totalAthletes: number;
  rank: number | null;
  current: PublicLeaderboardEntry | null;
  rival: PublicLeaderboardEntry | null;
  xpToPass: number | null;
  displayRows: { entry: PublicLeaderboardEntry; rank: number }[];
};

function sortByXp(entries: PublicLeaderboardEntry[]): PublicLeaderboardEntry[] {
  return [...entries].sort((a, b) => b.xp - a.xp || a.handle.localeCompare(b.handle));
}

/** Compact home-card rows: top 3 plus the viewer when not already shown. */
export function summarizeLeaderboardForHome(
  entries: PublicLeaderboardEntry[],
): LeaderboardHomeSummary {
  const sorted = sortByXp(entries);
  const totalAthletes = sorted.length;
  const rankIndex = sorted.findIndex((entry) => entry.isCurrentUser);
  const rank = rankIndex >= 0 ? rankIndex + 1 : null;
  const current = rankIndex >= 0 ? sorted[rankIndex] : null;
  const rival = rankIndex > 0 ? sorted[rankIndex - 1] : null;
  const xpToPass =
    current && rival ? Math.max(1, rival.xp - current.xp + 1) : null;

  const topThree = sorted.slice(0, 3).map((entry, index) => ({ entry, rank: index + 1 }));
  const seen = new Set(topThree.map((row) => row.entry.id));
  const displayRows = [...topThree];
  if (current && rank != null && !seen.has(current.id)) {
    displayRows.push({ entry: current, rank });
  }

  return {
    totalAthletes,
    rank,
    current,
    rival,
    xpToPass,
    displayRows,
  };
}
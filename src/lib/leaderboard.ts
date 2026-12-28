export interface LeaderboardEntry {
  id: string;
  userId: string;
  handle: string;
  xp: number;
  rankTitle: string;
  streakDays: number;
  verifiedSets: number;
  topPrLabel: string;
  proofUrl: string | null;
  updatedAt: string;
}

/** Shape returned from public leaderboard APIs (no internal userId). */
export type PublicLeaderboardEntry = Omit<LeaderboardEntry, "userId"> & {
  isCurrentUser: boolean;
  /** True for seeded demo rows on empty leaderboards (judges / fresh deploys). */
  isBenchmark?: boolean;
};

export function toPublicLeaderboardEntry(
  entry: LeaderboardEntry,
  viewerUserId: string,
): PublicLeaderboardEntry {
  const { userId, ...rest } = entry;
  return {
    ...rest,
    isCurrentUser: userId === viewerUserId,
  };
}

export function mapPublicLeaderboardEntries(
  entries: LeaderboardEntry[],
  viewerUserId: string,
  options?: { benchmarkIds?: Set<string> },
): PublicLeaderboardEntry[] {
  const benchmarkIds = options?.benchmarkIds;
  return entries.map((entry) => {
    const pub = toPublicLeaderboardEntry(entry, viewerUserId);
    if (benchmarkIds?.has(entry.id)) {
      return { ...pub, isBenchmark: true };
    }
    return pub;
  });
}

export function mergeLeaderboardWithBenchmarks(
  real: LeaderboardEntry[],
  benchmarks: LeaderboardEntry[],
): LeaderboardEntry[] {
  if (real.length === 0) return benchmarks;
  const handles = new Set(real.map((e) => e.handle.toLowerCase()));
  const extras = benchmarks.filter((b) => !handles.has(b.handle.toLowerCase()));
  return [...real, ...extras].sort(
    (a, b) => b.xp - a.xp || a.handle.localeCompare(b.handle),
  );
}

const HANDLE_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,22}[a-zA-Z0-9]$|^[a-zA-Z0-9]{2}$/;

export function normalizeLeaderboardHandle(raw: string): string | null {
  const handle = raw.trim();
  if (handle.length < 2 || handle.length > 24) return null;
  if (!HANDLE_RE.test(handle)) return null;
  return handle;
}

export function normalizeProofUrl(raw: unknown): string | null {
  if (raw == null || raw === "") return null;
  if (typeof raw !== "string") return null;
  const url = raw.trim();
  if (!url.startsWith("https://")) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatTopPrLabel(input: {
  exerciseName: string;
  reps: number;
  holdSeconds: number | null;
}): string {
  if (input.holdSeconds != null && input.holdSeconds > 0) {
    return `${input.exerciseName} · ${input.holdSeconds}s`;
  }
  return `${input.exerciseName} · ${input.reps} reps`;
}
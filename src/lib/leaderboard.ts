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
): PublicLeaderboardEntry[] {
  return entries.map((entry) => toPublicLeaderboardEntry(entry, viewerUserId));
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
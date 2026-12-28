import type { AthleteSnapshot } from "@/lib/athlete-state";

/** Heuristic ordering so tab mounts never apply a stale `/api/state` snapshot over fresher journey state. */
export function athleteSnapshotFreshness(s: AthleteSnapshot): number {
  let score = s.userProfile.onboardingCompleted ? 10_000_000 : 0;
  score += Math.max(0, s.player.xp) * 10;
  score += (s.completedDays?.length ?? 0) * 100;
  score += s.todaySets.reduce((sum, log) => sum + log.sets, 0);
  return score;
}

export function isAthleteSnapshotNewer(
  candidate: AthleteSnapshot,
  baseline: AthleteSnapshot,
): boolean {
  return athleteSnapshotFreshness(candidate) > athleteSnapshotFreshness(baseline);
}
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { isAthleteSnapshotNewer } from "@/lib/athleteSnapshotFreshness";
import {
  fetchCachedJson,
  setCached,
  cacheKeyForUrl,
  peekCached,
  invalidateCachedKeys,
} from "@/lib/clientFetchCache";

let inflight: Promise<AthleteSnapshot | null> | null = null;

const STATE_URL = "/api/state";
const STATE_KEY = cacheKeyForUrl(STATE_URL);

/** Deduplicates concurrent bootstrap reads of `/api/state` on first paint. */
export function fetchAthleteStateOnce(): Promise<AthleteSnapshot | null> {
  const cached = peekCached<AthleteSnapshot>(STATE_KEY, Number.POSITIVE_INFINITY);
  if (cached) {
    return Promise.resolve(cached);
  }
  if (!inflight) {
    inflight = fetchCachedJson<AthleteSnapshot>(STATE_URL, undefined, {
      skipBackgroundRevalidate: true,
    })
      .then((data) => data ?? null)
      .catch(() => null);
  }
  return inflight;
}

/** After any server mutation, refresh cache + bootstrap promise so tab mounts never revive stale state. */
export function seedAthleteStateCache(state: AthleteSnapshot): void {
  setCached(STATE_KEY, state);
  inflight = Promise.resolve(state);
  invalidateCachedKeys(
    (key) =>
      key.includes("/api/leaderboard") ||
      key.includes("/api/plan-days") ||
      key.includes("/api/skills"),
  );
}

export function resetAthleteStateBootstrapCache(): void {
  inflight = null;
}

/** Prefer `incoming` when it is strictly fresher than `current` (used by tab mounts). */
export function mergeAthleteSnapshotPreferNewer(
  incoming: AthleteSnapshot,
  current: AthleteSnapshot | null | undefined,
): AthleteSnapshot {
  if (!current?.player) return incoming;
  return isAthleteSnapshotNewer(incoming, current) ? incoming : current;
}
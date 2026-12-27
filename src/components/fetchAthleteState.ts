import type { AthleteSnapshot } from "@/lib/athlete-state";
import { fetchCachedJson, setCached, cacheKeyForUrl } from "@/lib/clientFetchCache";

let inflight: Promise<AthleteSnapshot | null> | null = null;

const STATE_URL = "/api/state";

/** Deduplicates concurrent bootstrap reads of `/api/state` on first paint. */
export function fetchAthleteStateOnce(): Promise<AthleteSnapshot | null> {
  if (!inflight) {
    inflight = fetchCachedJson<AthleteSnapshot>(STATE_URL)
      .then((data) => data ?? null)
      .catch(() => null);
  }
  return inflight;
}

export function seedAthleteStateCache(state: AthleteSnapshot): void {
  setCached(cacheKeyForUrl(STATE_URL), state);
}

export function resetAthleteStateBootstrapCache(): void {
  inflight = null;
}
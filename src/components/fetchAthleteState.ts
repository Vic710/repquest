import type { AthleteSnapshot } from "@/lib/athlete-state";

let inflight: Promise<AthleteSnapshot | null> | null = null;

/** Deduplicates concurrent bootstrap reads of `/api/state` on first paint. */
export function fetchAthleteStateOnce(): Promise<AthleteSnapshot | null> {
  if (!inflight) {
    inflight = fetch("/api/state")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AthleteSnapshot | null) => data ?? null)
      .catch(() => null);
  }
  return inflight;
}

export function resetAthleteStateBootstrapCache(): void {
  inflight = null;
}
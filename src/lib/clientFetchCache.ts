export const DEFAULT_STALE_MS = 45_000;

type CacheEntry = { data: unknown; fetchedAt: number };

const store = new Map<string, CacheEntry>();

export function cacheKeyForUrl(url: string, init?: RequestInit): string {
  const method = init?.method?.toUpperCase() ?? "GET";
  return `${method}:${url}`;
}

export function peekCached<T>(key: string, maxAgeMs = DEFAULT_STALE_MS): T | null {
  const entry = store.get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAt > maxAgeMs) return null;
  return entry.data as T;
}

export function setCached<T>(key: string, data: T): void {
  store.set(key, { data, fetchedAt: Date.now() });
}

export function invalidateCachedKeys(predicate: (key: string) => boolean): void {
  for (const key of store.keys()) {
    if (predicate(key)) store.delete(key);
  }
}

export function invalidateAthleteCaches(): void {
  invalidateCachedKeys(
    (key) =>
      key.includes("/api/state") ||
      key.includes("/api/leaderboard") ||
      key.includes("/api/plan-days") ||
      key.includes("/api/skills"),
  );
}

export function resetClientFetchCacheForTests(): void {
  store.clear();
}

export async function fetchCachedJson<T>(
  url: string,
  init?: RequestInit,
  options?: {
    maxAgeMs?: number;
    fetchFn?: typeof fetch;
    force?: boolean;
    skipBackgroundRevalidate?: boolean;
  },
): Promise<T | null> {
  const key = cacheKeyForUrl(url, init);
  const maxAgeMs = options?.maxAgeMs ?? DEFAULT_STALE_MS;
  const fetchFn = options?.fetchFn ?? fetch;

  if (!options?.force) {
    const fresh = peekCached<T>(key, maxAgeMs);
    if (fresh != null) {
      if (!options?.skipBackgroundRevalidate) {
        void fetchCachedJson<T>(url, init, {
          ...options,
          force: true,
          skipBackgroundRevalidate: true,
        }).catch(() => undefined);
      }
      return fresh;
    }
  }

  try {
    const response = await fetchFn(url, init);
    if (!response.ok) {
      const stale = store.get(key)?.data as T | undefined;
      return stale ?? null;
    }
    const data = (await response.json()) as T;
    setCached(key, data);
    return data;
  } catch {
    const stale = store.get(key)?.data as T | undefined;
    return stale ?? null;
  }
}
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchCachedJson,
  peekCached,
  resetClientFetchCacheForTests,
  setCached,
  cacheKeyForUrl,
} from "@/lib/clientFetchCache";

afterEach(() => {
  resetClientFetchCacheForTests();
  vi.useRealTimers();
});

describe("clientFetchCache", () => {
  it("serves fresh cache without refetching", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ streak: 3 }),
    });
    setCached(cacheKeyForUrl("/api/state"), { streak: 1 });

    const first = await fetchCachedJson<{ streak: number }>("/api/state", undefined, {
      maxAgeMs: 60_000,
      skipBackgroundRevalidate: true,
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(first?.streak).toBe(1);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("revalidates in the background after a stale miss", async () => {
    vi.useFakeTimers();
    setCached(cacheKeyForUrl("/api/state"), { streak: 1 });
    vi.advanceTimersByTime(1);
    const key = cacheKeyForUrl("/api/state");
    const entry = peekCached<{ streak: number }>(key, 0);
    expect(entry).toBeNull();

    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ streak: 5 }),
    });

    const data = await fetchCachedJson<{ streak: number }>("/api/state", undefined, {
      maxAgeMs: 0,
      fetchFn: fetchFn as unknown as typeof fetch,
    });
    expect(data?.streak).toBe(5);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
});
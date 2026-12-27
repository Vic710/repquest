import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OFFLINE_LOG_QUEUE_KEY,
  enqueueOfflineLog,
  flushOfflineLogQueue,
  getOfflineQueueCount,
  resetOfflineQueueForTests,
} from "@/lib/offlineQueue";

describe("offlineQueue", () => {
  const storage = new Map<string, string>();

  beforeEach(() => {
    resetOfflineQueueForTests();
    storage.clear();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      },
      addEventListener: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("enqueues and flushes logs", async () => {
    enqueueOfflineLog({ exerciseName: "Squats", reps: 10, sets: 1 });
    enqueueOfflineLog({ exerciseName: "Pull-Ups", reps: 5, sets: 1 });
    expect(getOfflineQueueCount()).toBe(2);

    const fetchFn = vi.fn().mockResolvedValue({ ok: true });
    const flushed = await flushOfflineLogQueue(fetchFn as unknown as typeof fetch);
    expect(flushed).toBe(2);
    expect(getOfflineQueueCount()).toBe(0);
    expect(storage.has(OFFLINE_LOG_QUEUE_KEY)).toBe(true);
  });
});
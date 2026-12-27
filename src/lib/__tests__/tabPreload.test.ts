import { afterEach, describe, expect, it, vi } from "vitest";
import { resetTabWarmupForTests, scheduleTabWarmup } from "@/lib/tabPreload";

describe("tabPreload", () => {
  afterEach(() => {
    resetTabWarmupForTests();
    vi.unstubAllGlobals();
  });

  it("schedules chunk and API warmup once", () => {
    const ric = vi.fn((cb: IdleRequestCallback) => {
      cb({ didTimeout: false, timeRemaining: () => 50 } as IdleDeadline);
      return 1;
    });
    const win = globalThis.window ?? ({} as Window & typeof globalThis);
    vi.stubGlobal("window", {
      ...win,
      requestIdleCallback: ric,
      setTimeout: (fn: () => void) => {
        fn();
        return 0 as unknown as ReturnType<typeof setTimeout>;
      },
    });

    scheduleTabWarmup();
    scheduleTabWarmup();

    expect(ric).toHaveBeenCalledTimes(1);
  });
});
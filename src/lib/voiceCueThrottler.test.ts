import { describe, expect, it, vi } from "vitest";
import { VoiceCueThrottler } from "@/lib/voiceCueThrottler";

describe("VoiceCueThrottler", () => {
  it("enforces cooldown and blocks overlapping calls", async () => {
    let clock = 1000;
    const speak = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          setTimeout(resolve, 100);
        }),
    );
    const throttler = new VoiceCueThrottler({
      cooldownMs: 4500,
      now: () => clock,
      speak,
    });

    expect(await throttler.trySpeak("Good rep, 1!")).toBe(true);
    expect(speak).toHaveBeenCalledTimes(1);
    clock += 500;
    expect(await throttler.trySpeak("Too soon")).toBe(false);
    expect(speak).toHaveBeenCalledTimes(1);

    clock += 5000;
    expect(throttler.canSpeak()).toBe(true);
    expect(await throttler.trySpeak("Good rep, 2!")).toBe(true);
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it("blocks cues after stop until reset re-enables emission", async () => {
    const speak = vi.fn(async () => {});
    const throttler = new VoiceCueThrottler({ speak });
    throttler.stop();
    expect(await throttler.trySpeak("blocked")).toBe(false);
    expect(speak).not.toHaveBeenCalled();
    throttler.reset();
    expect(await throttler.trySpeak("live again")).toBe(true);
    expect(speak).toHaveBeenCalledWith("live again");
  });

  it("resets cleanly after stop", async () => {
    let clock = 0;
    const speak = vi.fn(async () => {});
    const throttler = new VoiceCueThrottler({ cooldownMs: 1000, now: () => clock, speak });
    await throttler.trySpeak("cue");
    throttler.stop();
    throttler.reset();
    clock = 5000;
    expect(throttler.canSpeak()).toBe(true);
    expect(await throttler.trySpeak("after reset")).toBe(true);
  });
});
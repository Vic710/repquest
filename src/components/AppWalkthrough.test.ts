/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { scheduleWalkthroughJump } from "@/components/AppWalkthrough";

describe("scheduleWalkthroughJump", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("closes the tour before navigating to a tab", () => {
    vi.useFakeTimers();
    const order: string[] = [];
    scheduleWalkthroughJump({
      onClose: () => order.push("close"),
      navigate: () => order.push("navigate"),
    });
    expect(order).toEqual(["close"]);
    vi.runAllTimers();
    expect(order).toEqual(["close", "navigate"]);
  });
});
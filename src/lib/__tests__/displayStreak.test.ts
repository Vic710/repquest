import { describe, expect, it } from "vitest";
import { displayStreak } from "@/lib/displayStreak";

describe("displayStreak", () => {
  it("prefers the higher of athlete and plan streaks", () => {
    expect(displayStreak(2, 0)).toBe(2);
    expect(displayStreak(0, 3)).toBe(3);
    expect(displayStreak(2, 3)).toBe(3);
  });

  it("clamps negatives and non-integers", () => {
    expect(displayStreak(-1, 1)).toBe(1);
    expect(displayStreak(2.9, 1)).toBe(2);
  });
});
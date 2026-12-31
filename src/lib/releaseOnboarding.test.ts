import { describe, expect, it } from "vitest";
import {
  DEFAULT_RELEASE_ANSWERS,
  nextReleaseStep,
  parseReleaseAnswers,
  previousReleaseStep,
  projectedProgress,
} from "@/lib/releaseOnboarding";

describe("release onboarding state", () => {
  it("walks forward and back through the quiz", () => {
    expect(nextReleaseStep("welcome")).toBe("goal");
    expect(previousReleaseStep("goal")).toBe("welcome");
    expect(nextReleaseStep("paywall")).toBeNull();
  });

  it("rejects incomplete answers and accepts a full quiz", () => {
    expect(parseReleaseAnswers({ goal: "first_pullup" })).toBeNull();
    const parsed = parseReleaseAnswers(DEFAULT_RELEASE_ANSWERS);
    expect(parsed?.goal).toBe("first_pullup");
    expect(parsed?.daysPerWeek).toBe(3);
  });

  it("builds a rising projection from the self-tests", () => {
    const points = projectedProgress(DEFAULT_RELEASE_ANSWERS);
    expect(points[0]?.week).toBe(0);
    expect(points.at(-1)!.score).toBeGreaterThan(points[0]!.score);
  });
});

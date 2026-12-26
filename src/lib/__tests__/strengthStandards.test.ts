import { describe, expect, it } from "vitest";
import {
  STRENGTH_STANDARDS,
  buildStrengthStandardResults,
  formatStrengthPrLabel,
  gapToNextTier,
  tierForMetric,
  tierIndexForMetric,
} from "@/lib/strengthStandards";
import type { ExercisePrSummary } from "@/lib/progress";

const pushStandard = STRENGTH_STANDARDS.find((s) => s.id === "push-ups")!;

describe("strengthStandards", () => {
  it("formats PR labels with a space before reps", () => {
    expect(formatStrengthPrLabel("reps", 10)).toBe("10 reps");
    expect(formatStrengthPrLabel("reps", 2)).toMatch(/\d+ reps$/);
    expect(formatStrengthPrLabel("hold", 30)).toBe("30s");
  });

  it("maps metrics to tiers", () => {
    expect(tierForMetric(4, pushStandard.thresholds)).toBe("Beginner");
    expect(tierForMetric(15, pushStandard.thresholds)).toBe("Novice");
    expect(tierForMetric(60, pushStandard.thresholds)).toBe("Elite");
    expect(tierIndexForMetric(25, pushStandard.thresholds)).toBe(2);
  });

  it("computes gap to the next tier", () => {
    const idx = tierIndexForMetric(12, pushStandard.thresholds);
    const { nextTier, gap } = gapToNextTier(12, pushStandard.thresholds, idx);
    expect(nextTier).toBe("Novice");
    expect(gap).toBe(3);
  });

  it("returns null gap at elite", () => {
    const eliteIdx = tierIndexForMetric(80, pushStandard.thresholds);
    expect(gapToNextTier(80, pushStandard.thresholds, eliteIdx)).toEqual({
      nextTier: null,
      gap: null,
    });
  });

  it("builds results from PR board rows", () => {
    const prBoard: ExercisePrSummary[] = [
      {
        exerciseName: "Push-Ups",
        bestSetReps: 18,
        bestHoldSeconds: 0,
        lifetimeReps: 200,
        lifetimeHoldSeconds: 0,
        sessionCount: 12,
        verifiedCount: 1,
        bestFormScore: 91,
      },
    ];
    const results = buildStrengthStandardResults(prBoard);
    expect(results).toHaveLength(1);
    expect(results[0]?.tier).toBe("Novice");
    expect(results[0]?.verifiedPr).toBe(true);
    expect(results[0]?.gap).toBe(7);
  });
});
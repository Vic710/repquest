import { describe, expect, it } from "vitest";
import { buildMatchedPlanPreview, formatPrescriptionLine } from "@/lib/matchedPlanPreview";
import { SKIP_ONBOARDING_DRAFT } from "@/lib/onboardingFlow";

describe("buildMatchedPlanPreview", () => {
  it("builds a preview from onboarding draft answers", () => {
    const preview = buildMatchedPlanPreview(SKIP_ONBOARDING_DRAFT);
    expect(preview.planTitle).toContain("30-Day");
    expect(preview.weeklyCadence).toBe("3 days / week");
    expect(preview.sessionMinutes).toBe(30);
    expect(preview.previewExercises.length).toBeGreaterThan(0);
    expect(preview.previewExercises.length).toBeLessThanOrEqual(4);
  });

  it("formats exercise prescription lines", () => {
    const preview = buildMatchedPlanPreview(SKIP_ONBOARDING_DRAFT);
    const line = formatPrescriptionLine(preview.previewExercises[0]!);
    expect(line).toContain("·");
    expect(line.length).toBeGreaterThan(3);
  });
});
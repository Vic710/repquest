import { describe, expect, it } from "vitest";
import { fallbackGeneratedPlan, generateReleasePlan, teaserPlan } from "@/lib/planGeneration";
import { DEFAULT_RELEASE_ANSWERS } from "@/lib/releaseOnboarding";

describe("plan generation fallback", () => {
  it("builds a deterministic plan from the quiz answers", () => {
    const plan = fallbackGeneratedPlan({
      ...DEFAULT_RELEASE_ANSWERS,
      goal: "handstand",
      trainingDays: ["tue", "thu", "sat"],
      daysPerWeek: 3,
    });
    expect(plan.title).toContain("Handstand");
    expect(plan.days).toHaveLength(3);
    expect(plan.firstSession.length).toBeGreaterThan(0);
  });

  it("uses the fallback when Sarvam is not configured", async () => {
    const previous = process.env.SARVAM_API_KEY;
    delete process.env.SARVAM_API_KEY;
    const result = await generateReleasePlan(DEFAULT_RELEASE_ANSWERS);
    expect(result.source).toBe("fallback");
    expect(result.plan.days.length).toBeGreaterThan(0);
    if (previous) process.env.SARVAM_API_KEY = previous;
  });

  it("locks later days in the teaser", () => {
    const teaser = teaserPlan(fallbackGeneratedPlan(DEFAULT_RELEASE_ANSWERS));
    expect(teaser.days[0]?.blocks[0]).not.toBe("Locked until you start the plan");
    if (teaser.days[1]) {
      expect(teaser.days[1].blocks).toEqual(["Locked until you start the plan"]);
    }
  });
});

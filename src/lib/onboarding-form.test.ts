import { describe, expect, it } from "vitest";
import { onboardingFormFromProfile } from "@/lib/onboarding-form";

describe("onboarding form defaults", () => {
  it("prefills the saved goal, level, language, and daily target", () => {
    expect(
      onboardingFormFromProfile(
        {
          goal: "muscle_up",
          level: "intermediate",
          preferredLanguage: "hi-IN",
          dailyTargetSets: 5,
        },
        "en-IN",
      ),
    ).toEqual({
      goal: "muscle_up",
      level: "intermediate",
      preferredLanguage: "hi-IN",
      dailyTargetSets: 5,
    });
  });

  it("falls back to beginner pull-up defaults when no profile is saved", () => {
    expect(onboardingFormFromProfile(null, "en-IN")).toEqual({
      goal: "first_pullup",
      level: "beginner",
      preferredLanguage: "en-IN",
      dailyTargetSets: 3,
    });
  });
});

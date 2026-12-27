import { describe, expect, it } from "vitest";
import {
  HOME_QUICK_START_GOALS,
  sampleWorkoutPlanDay,
  shouldShowPersonalizedWorkoutHero,
  shouldShowPreOnboardingHero,
} from "@/lib/homePreOnboarding";
import { RESOLUTION_GOALS } from "@/lib/userProfile";

describe("home pre-onboarding hero state", () => {
  it("shows build-plan hero until onboarding is completed", () => {
    expect(shouldShowPreOnboardingHero(false)).toBe(true);
    expect(shouldShowPreOnboardingHero(true)).toBe(false);
  });

  it("shows personalized workout hero only after onboarding with no completed days", () => {
    expect(shouldShowPersonalizedWorkoutHero(false, 0)).toBe(false);
    expect(shouldShowPersonalizedWorkoutHero(true, 0)).toBe(true);
    expect(shouldShowPersonalizedWorkoutHero(true, 2)).toBe(false);
  });

  it("maps quick-start pills to known profile resolution goals", () => {
    for (const pill of HOME_QUICK_START_GOALS) {
      expect(RESOLUTION_GOALS.includes(pill.resolutionGoal)).toBe(true);
    }
    expect(HOME_QUICK_START_GOALS.length).toBe(5);
  });

  it("returns a sample Day 1 plan for try-sample workout", () => {
    const day = sampleWorkoutPlanDay();
    expect(day.dayNumber).toBe(1);
    expect(day.exercises.length).toBeGreaterThan(0);
  });
});
import { describe, expect, it } from "vitest";
import {
  SKIP_ONBOARDING_DRAFT,
  athleteLevelFromStartingPoint,
  dayOnePlanForDraft,
  planGoalFromPrimaryFocus,
  profilePayloadFromOnboardingDraft,
  resolutionGoalFromPrimaryFocus,
  showBarWithoutEquipmentNote,
} from "@/lib/onboardingFlow";

describe("onboardingFlow", () => {
  it("maps primary focus to stored resolution goals and plan goals", () => {
    expect(resolutionGoalFromPrimaryFocus("first_pullup")).toBe("first-10-pullups");
    expect(resolutionGoalFromPrimaryFocus("muscle_up")).toBe("first-muscle-up");
    expect(planGoalFromPrimaryFocus("first_pullup")).toBe("first_pullup");
    expect(planGoalFromPrimaryFocus("skills_unlock")).toBe("handstand");
  });

  it("maps starting point to athlete level", () => {
    expect(athleteLevelFromStartingPoint("new_to_training")).toBe("beginner");
    expect(athleteLevelFromStartingPoint("trains_skills")).toBe("advanced");
  });

  it("builds day 1 workout from draft", () => {
    const day = dayOnePlanForDraft(SKIP_ONBOARDING_DRAFT);
    expect(day.dayNumber).toBe(1);
    expect(day.exercises.length).toBeGreaterThan(0);
  });

  it("builds profile payload for API", () => {
    const body = profilePayloadFromOnboardingDraft(SKIP_ONBOARDING_DRAFT, true);
    expect(body.goal).toBe("first-10-pullups");
    expect(body.sessionMinutes).toBe(30);
    expect(body.primaryFocus).toBe("first_pullup");
    expect(body.onboardingCompleted).toBe(true);
    expect(body.level).toBe("beginner");
    expect(body.weeklyDaysTarget).toBe(3);
  });

  it("flags bar goal without equipment", () => {
    expect(showBarWithoutEquipmentNote("first_pullup", "none")).toBe(true);
    expect(showBarWithoutEquipmentNote("first_pullup", "pullup_bar")).toBe(false);
    expect(showBarWithoutEquipmentNote("muscle_up", "none")).toBe(false);
  });
});
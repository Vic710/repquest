import { resolvePlanDayForAthlete } from "@/lib/athletePlan";
import type { OnboardingPrimaryFocus } from "@/lib/onboardingFlow";
import type { ResolutionGoal } from "@/lib/userProfile";
import { RESOLUTION_GOAL_LABELS } from "@/lib/userProfile";
import type { PlanDay } from "@/lib/workoutPlans";

/** When false, Home shows the build-plan hero instead of the workout hero. */
export function shouldShowPreOnboardingHero(onboardingCompleted: boolean): boolean {
  return !onboardingCompleted;
}

/** Personalized Day 1 hero after onboarding, before any plan day is completed. */
export function shouldShowPersonalizedWorkoutHero(
  onboardingCompleted: boolean,
  completedDaysCount: number,
): boolean {
  return onboardingCompleted && completedDaysCount === 0;
}

export type HomeQuickStartGoal = {
  pillLabel: string;
  resolutionGoal: ResolutionGoal;
  primaryFocus: OnboardingPrimaryFocus;
};

/** Quick-start pills on the pre-onboarding hero — maps to profile goals + onboarding focus. */
export const HOME_QUICK_START_GOALS: HomeQuickStartGoal[] = [
  {
    pillLabel: "First 10 Pull-Ups",
    resolutionGoal: "first-10-pullups",
    primaryFocus: "first_pullup",
  },
  {
    pillLabel: "50 Push-Ups",
    resolutionGoal: "50-pushups",
    primaryFocus: "pushup_strength",
  },
  {
    pillLabel: "First Muscle-Up",
    resolutionGoal: "first-muscle-up",
    primaryFocus: "muscle_up",
  },
  {
    pillLabel: "Handstand Hold",
    resolutionGoal: "handstand-core",
    primaryFocus: "skills_unlock",
  },
  {
    pillLabel: "Full-Body Consistency",
    resolutionGoal: "50-pushups",
    primaryFocus: "daily_consistency",
  },
];

export function homeQuickStartLabel(goal: ResolutionGoal): string {
  return RESOLUTION_GOAL_LABELS[goal];
}

/** Default guided sample for visitors who skip onboarding. */
export function sampleWorkoutPlanDay(): PlanDay {
  return resolvePlanDayForAthlete("first_pullup", "beginner", 1, "none");
}
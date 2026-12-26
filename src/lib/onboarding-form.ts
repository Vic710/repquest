import type { AthleteGoal, AthleteLevel } from "@/lib/retention";
import type { LanguageCode } from "@/lib/types";

export interface OnboardingFormValues {
  goal: AthleteGoal;
  level: AthleteLevel;
  preferredLanguage: LanguageCode;
  dailyTargetSets: number;
}

export function onboardingFormFromProfile(
  profile:
    | {
        goal?: string;
        level?: string;
        preferredLanguage?: string;
        dailyTargetSets?: number;
      }
    | null
    | undefined,
  fallbackLanguage: LanguageCode,
): OnboardingFormValues {
  const goals: AthleteGoal[] = ["first_pullup", "muscle_up", "handstand", "daily_consistency"];
  const levels: AthleteLevel[] = ["beginner", "intermediate", "advanced"];
  const languages: LanguageCode[] = ["en-IN", "hi-IN", "mr-IN", "ta-IN", "te-IN", "bn-IN"];
  const goal = goals.includes(profile?.goal as AthleteGoal)
    ? (profile?.goal as AthleteGoal)
    : "first_pullup";
  const level = levels.includes(profile?.level as AthleteLevel)
    ? (profile?.level as AthleteLevel)
    : "beginner";
  const preferredLanguage = languages.includes(profile?.preferredLanguage as LanguageCode)
    ? (profile?.preferredLanguage as LanguageCode)
    : fallbackLanguage;
  const dailyTargetSets =
    typeof profile?.dailyTargetSets === "number" && profile.dailyTargetSets >= 1
      ? Math.min(12, Math.round(profile.dailyTargetSets))
      : 3;
  return { goal, level, preferredLanguage, dailyTargetSets };
}

import type { LanguageCode } from "@/lib/types";
import type { AthleteLevel } from "@/lib/retention";
import { resolvePlanDayForAthlete } from "@/lib/athletePlan";
import type { PlanDay, ResolutionGoal as PlanResolutionGoal } from "@/lib/workoutPlans";
import {
  type AdaptiveProfileMode,
  type CoachPersona,
  type EquipmentOption,
  type ResolutionGoal,
  isAdaptiveProfileMode,
  mapResolutionGoalToAthleteGoal,
} from "@/lib/userProfile";

export const ONBOARDING_PRIMARY_FOCUS = [
  "first_pullup",
  "pushup_strength",
  "daily_consistency",
  "form_safety",
  "skills_unlock",
  "muscle_up",
] as const;

export type OnboardingPrimaryFocus = (typeof ONBOARDING_PRIMARY_FOCUS)[number];

export const ONBOARDING_STARTING_POINT = [
  "new_to_training",
  "pushups_5_15",
  "pushups_15_plus",
  "trains_skills",
] as const;

export type OnboardingStartingPoint = (typeof ONBOARDING_STARTING_POINT)[number];

export const ONBOARDING_WEEKLY_DAYS = [2, 3, 4, 5] as const;
export type OnboardingWeeklyDays = (typeof ONBOARDING_WEEKLY_DAYS)[number];

export const ONBOARDING_SESSION_MINUTES = [15, 30, 45] as const;
export type OnboardingSessionMinutes = (typeof ONBOARDING_SESSION_MINUTES)[number];

export interface OnboardingDraft {
  primaryFocus: OnboardingPrimaryFocus;
  startingPoint: OnboardingStartingPoint;
  equipment: EquipmentOption;
  weeklyDays: OnboardingWeeklyDays;
  sessionMinutes: OnboardingSessionMinutes;
  language: LanguageCode;
  coachPersona: CoachPersona;
  adaptiveMode: AdaptiveProfileMode;
  heightCm: number | null;
  weightKg: number | null;
}

export const SKIP_ONBOARDING_DRAFT: OnboardingDraft = {
  primaryFocus: "first_pullup",
  startingPoint: "new_to_training",
  equipment: "none",
  weeklyDays: 3,
  sessionMinutes: 30,
  language: "en-IN",
  coachPersona: "encouraging",
  adaptiveMode: "none",
  heightCm: null,
  weightKg: null,
};

export const ONBOARDING_LANGUAGE_OPTIONS: {
  code: LanguageCode;
  label: string;
  scriptLabel: string;
}[] = [
  { code: "en-IN", label: "English / Hinglish", scriptLabel: "English / Hinglish" },
  { code: "hi-IN", label: "Hindi", scriptLabel: "हिन्दी" },
  { code: "mr-IN", label: "Marathi", scriptLabel: "मराठी" },
  { code: "ta-IN", label: "Tamil", scriptLabel: "தமிழ்" },
  { code: "te-IN", label: "Telugu", scriptLabel: "తెలుగు" },
  { code: "bn-IN", label: "Bengali", scriptLabel: "বাংলা" },
];

export const ONBOARDING_GREETING_SAMPLES: Record<LanguageCode, string> = {
  "en-IN": "Hey champion — I'm your coach. Let's build strength one clean set at a time.",
  "hi-IN": "नमस्ते! मैं आपका कोच हूँ — आज से हम मिलकर ताकत बनाएँगे।",
  "mr-IN": "नमस्कार! मी तुमचा कोच आहे — चला आज पहिला सेट सुरू करूया.",
  "ta-IN": "வணக்கம்! நான் உங்கள் பயிற்சியாளர் — இன்று முதல் செட் தொடங்கலாம்.",
  "te-IN": "నమస్తే! నేను మీ కోచ్ — ఈ రోజు మొదటి సెట్ నుంచి ప్రారంభిద్దాం.",
  "bn-IN": "নমস্কার! আমি আপনার কোচ — চলুন আজ প্রথম সেট দিয়ে শুরু করি.",
};

export function isOnboardingPrimaryFocus(value: unknown): value is OnboardingPrimaryFocus {
  return ONBOARDING_PRIMARY_FOCUS.includes(value as OnboardingPrimaryFocus);
}

export function isOnboardingStartingPoint(value: unknown): value is OnboardingStartingPoint {
  return ONBOARDING_STARTING_POINT.includes(value as OnboardingStartingPoint);
}

export function resolutionGoalFromPrimaryFocus(focus: OnboardingPrimaryFocus): ResolutionGoal {
  switch (focus) {
    case "first_pullup":
      return "first-10-pullups";
    case "pushup_strength":
    case "daily_consistency":
    case "form_safety":
      return "50-pushups";
    case "skills_unlock":
      return "handstand-core";
    case "muscle_up":
      return "first-muscle-up";
  }
}

export function planGoalFromPrimaryFocus(focus: OnboardingPrimaryFocus): PlanResolutionGoal {
  switch (focus) {
    case "first_pullup":
      return "first_pullup";
    case "pushup_strength":
    case "form_safety":
      return "daily_consistency";
    case "daily_consistency":
      return "daily_consistency";
    case "skills_unlock":
      return "handstand";
    case "muscle_up":
      return "muscle_up";
  }
}

export function athleteLevelFromStartingPoint(point: OnboardingStartingPoint): AthleteLevel {
  switch (point) {
    case "new_to_training":
    case "pushups_5_15":
      return "beginner";
    case "pushups_15_plus":
      return "intermediate";
    case "trains_skills":
      return "advanced";
  }
}

export function onboardingMatchedSummary(draft: OnboardingDraft): string {
  const focusLabels: Record<OnboardingPrimaryFocus, string> = {
    first_pullup: "First pull-up path",
    pushup_strength: "Push-up strength",
    daily_consistency: "Daily consistency",
    form_safety: "Safe form & joints",
    skills_unlock: "Skill unlocks",
    muscle_up: "Muscle-up prep",
  };
  const level = athleteLevelFromStartingPoint(draft.startingPoint);
  return `Matched to you · ${focusLabels[draft.primaryFocus]} · ${level} · ${draft.weeklyDays} days/week · ${draft.sessionMinutes} min`;
}

export function dayOnePlanForDraft(draft: OnboardingDraft): PlanDay {
  return resolvePlanDayForAthlete(
    planGoalFromPrimaryFocus(draft.primaryFocus),
    athleteLevelFromStartingPoint(draft.startingPoint),
    1,
    draft.equipment,
  );
}

export function profilePayloadFromOnboardingDraft(
  draft: OnboardingDraft,
  onboardingCompleted: boolean,
): Record<string, unknown> {
  const goal = resolutionGoalFromPrimaryFocus(draft.primaryFocus);
  return {
    goal,
    equipment: draft.equipment,
    language: draft.language,
    coachPersona: draft.coachPersona,
    onboardingCompleted,
    primaryFocus: draft.primaryFocus,
    sessionMinutes: draft.sessionMinutes,
    level: athleteLevelFromStartingPoint(draft.startingPoint),
    weeklyDaysTarget: draft.weeklyDays,
    dailyTargetSets: 3,
    athleteGoal: mapResolutionGoalToAthleteGoal(goal),
    adaptiveMode: isAdaptiveProfileMode(draft.adaptiveMode) ? draft.adaptiveMode : "none",
    heightCm: draft.heightCm,
    weightKg: draft.weightKg,
  };
}

export function showBarWithoutEquipmentNote(
  focus: OnboardingPrimaryFocus,
  equipment: EquipmentOption,
): boolean {
  return focus === "first_pullup" && equipment === "none";
}
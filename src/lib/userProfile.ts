import type { LanguageCode } from "@/lib/types";
import type { AthleteGoal } from "@/lib/retention";
import { isLanguageCode } from "@/lib/languages";

export const RESOLUTION_GOALS = [
  "first-10-pullups",
  "50-pushups",
  "first-muscle-up",
  "handstand-core",
] as const;

export type ResolutionGoal = (typeof RESOLUTION_GOALS)[number];

export const COACH_PERSONAS = ["encouraging", "drill_sergeant", "gym_bro"] as const;

export type CoachPersona = (typeof COACH_PERSONAS)[number];

export const EQUIPMENT_OPTIONS = ["none", "pullup_bar", "full_park"] as const;

export type EquipmentOption = (typeof EQUIPMENT_OPTIONS)[number];

export const ADAPTIVE_PROFILE_MODES = [
  "none",
  "wheelchair-seated",
  "lower-limb",
  "wrist-friendly",
  "upper-limb",
  "joint-safe",
] as const;

export type AdaptiveProfileMode = (typeof ADAPTIVE_PROFILE_MODES)[number];

export interface UserProfile {
  userId: string;
  goal: ResolutionGoal;
  coachPersona: CoachPersona;
  equipment: EquipmentOption;
  language: LanguageCode;
  onboardingCompleted: boolean;
  dailyChallengeCompletedDate: string | null;
  sessionMinutes: number;
  primaryFocus: string;
  adaptiveMode: AdaptiveProfileMode;
  heightCm: number | null;
  weightKg: number | null;
  updatedAt: string;
}

export const DEFAULT_USER_PROFILE: Omit<UserProfile, "userId" | "updatedAt"> = {
  goal: "first-10-pullups",
  coachPersona: "encouraging",
  equipment: "none",
  language: "en-IN",
  onboardingCompleted: false,
  dailyChallengeCompletedDate: null,
  sessionMinutes: 30,
  primaryFocus: "first_pullup",
  adaptiveMode: "none",
  heightCm: null,
  weightKg: null,
};

export function isResolutionGoal(value: unknown): value is ResolutionGoal {
  return RESOLUTION_GOALS.includes(value as ResolutionGoal);
}

export function isCoachPersona(value: unknown): value is CoachPersona {
  return COACH_PERSONAS.includes(value as CoachPersona);
}

export function isEquipmentOption(value: unknown): value is EquipmentOption {
  return EQUIPMENT_OPTIONS.includes(value as EquipmentOption);
}

export function isAdaptiveProfileMode(value: unknown): value is AdaptiveProfileMode {
  return ADAPTIVE_PROFILE_MODES.includes(value as AdaptiveProfileMode);
}

export function parseUserLanguage(value: unknown, fallback: LanguageCode): LanguageCode {
  return isLanguageCode(String(value ?? "")) ? (value as LanguageCode) : fallback;
}

export function mapResolutionGoalToAthleteGoal(goal: ResolutionGoal): AthleteGoal {
  switch (goal) {
    case "first-10-pullups":
      return "first_pullup";
    case "50-pushups":
      return "daily_consistency";
    case "first-muscle-up":
      return "muscle_up";
    case "handstand-core":
      return "handstand";
  }
}

export const RESOLUTION_GOAL_LABELS: Record<ResolutionGoal, string> = {
  "first-10-pullups": "First 10 Pull-Ups",
  "50-pushups": "50 Strict Push-Ups",
  "first-muscle-up": "First Muscle-Up",
  "handstand-core": "Core & Handstand",
};

export const COACH_PERSONA_LABELS: Record<CoachPersona, string> = {
  encouraging: "Supportive",
  drill_sergeant: "Strict",
  gym_bro: "Hype",
};

export const EQUIPMENT_LABELS: Record<EquipmentOption, string> = {
  none: "Bodyweight Only",
  pullup_bar: "Pull-Up Bar",
  full_park: "Full Calisthenics Park",
};
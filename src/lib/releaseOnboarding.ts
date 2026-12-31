import type { LanguageCode } from "@/lib/types";
import { isLanguageCode } from "@/lib/languages";
import type { CoachPersona } from "@/lib/userProfile";
import { isCoachPersona } from "@/lib/userProfile";

export const RELEASE_GOALS = [
  "first_pullup",
  "muscle_up",
  "handstand",
  "planche",
  "general_strength",
  "fat_loss",
] as const;
export type ReleaseGoal = (typeof RELEASE_GOALS)[number];

export const RELEASE_SEX = ["female", "male", "prefer_not"] as const;
export type ReleaseSex = (typeof RELEASE_SEX)[number];

export const RELEASE_EQUIPMENT = [
  "none",
  "pullup_bar",
  "dip_bars",
  "parallettes",
  "rings",
  "gym",
] as const;
export type ReleaseEquipment = (typeof RELEASE_EQUIPMENT)[number];

export const RELEASE_SPORTS = ["none", "running", "mma", "team_sport", "other"] as const;
export type ReleaseSport = (typeof RELEASE_SPORTS)[number];

export const RELEASE_WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type ReleaseWeekday = (typeof RELEASE_WEEKDAYS)[number];

export const RELEASE_INJURIES = [
  "none",
  "wrist",
  "shoulder",
  "elbow",
  "lower_back",
  "knee",
  "adaptive",
] as const;
export type ReleaseInjury = (typeof RELEASE_INJURIES)[number];

export interface ReleaseOnboardingAnswers {
  goal: ReleaseGoal;
  maxPushups: number;
  maxPullups: number;
  deadHangSec: number;
  plankSec: number;
  wallHandstandSec: number;
  heightCm: number;
  weightKg: number;
  age: number;
  sex: ReleaseSex;
  injuries: ReleaseInjury[];
  equipment: ReleaseEquipment[];
  daysPerWeek: number;
  sessionMinutes: number;
  trainingDays: ReleaseWeekday[];
  otherSports: ReleaseSport[];
  motivation: CoachPersona;
  language: LanguageCode;
  voiceCoach: boolean;
  reminderTime: string;
}

export const DEFAULT_RELEASE_ANSWERS: ReleaseOnboardingAnswers = {
  goal: "first_pullup",
  maxPushups: 8,
  maxPullups: 0,
  deadHangSec: 15,
  plankSec: 30,
  wallHandstandSec: 0,
  heightCm: 170,
  weightKg: 68,
  age: 24,
  sex: "prefer_not",
  injuries: ["none"],
  equipment: ["none"],
  daysPerWeek: 3,
  sessionMinutes: 30,
  trainingDays: ["mon", "wed", "fri"],
  otherSports: ["none"],
  motivation: "encouraging",
  language: "en-IN",
  voiceCoach: true,
  reminderTime: "19:00",
};

export const RELEASE_STEP_IDS = [
  "welcome",
  "goal",
  "science",
  "pushups",
  "pullups",
  "deadhang",
  "plank",
  "handstand",
  "proof",
  "body",
  "injuries",
  "equipment",
  "schedule",
  "sports",
  "motivation",
  "language",
  "voice",
  "reminder",
  "progress",
  "account",
  "building",
  "teaser",
  "paywall",
] as const;

export type ReleaseStepId = (typeof RELEASE_STEP_IDS)[number];

export const RELEASE_GOAL_LABELS: Record<ReleaseGoal, string> = {
  first_pullup: "First pull-up",
  muscle_up: "Muscle-up",
  handstand: "Handstand",
  planche: "Planche",
  general_strength: "General strength",
  fat_loss: "Fat loss",
};

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

function asList<T extends string>(value: unknown, allowed: readonly T[], fallback: T[]): T[] {
  if (!Array.isArray(value)) return fallback;
  const next = value.filter((item): item is T => allowed.includes(item as T));
  return next.length > 0 ? Array.from(new Set(next)) : fallback;
}

export function parseReleaseAnswers(value: unknown): ReleaseOnboardingAnswers | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (!RELEASE_GOALS.includes(body.goal as ReleaseGoal)) return null;
  const language = String(body.language ?? "");
  if (!isLanguageCode(language)) return null;
  if (!isCoachPersona(body.motivation)) return null;
  const reminder = String(body.reminderTime ?? "");
  if (!/^\d{2}:\d{2}$/.test(reminder)) return null;

  return {
    goal: body.goal as ReleaseGoal,
    maxPushups: clampInt(body.maxPushups, 0, 200, DEFAULT_RELEASE_ANSWERS.maxPushups),
    maxPullups: clampInt(body.maxPullups, 0, 100, DEFAULT_RELEASE_ANSWERS.maxPullups),
    deadHangSec: clampInt(body.deadHangSec, 0, 300, DEFAULT_RELEASE_ANSWERS.deadHangSec),
    plankSec: clampInt(body.plankSec, 0, 600, DEFAULT_RELEASE_ANSWERS.plankSec),
    wallHandstandSec: clampInt(body.wallHandstandSec, 0, 300, DEFAULT_RELEASE_ANSWERS.wallHandstandSec),
    heightCm: clampInt(body.heightCm, 120, 230, DEFAULT_RELEASE_ANSWERS.heightCm),
    weightKg: clampInt(body.weightKg, 35, 200, DEFAULT_RELEASE_ANSWERS.weightKg),
    age: clampInt(body.age, 13, 80, DEFAULT_RELEASE_ANSWERS.age),
    sex: RELEASE_SEX.includes(body.sex as ReleaseSex) ? (body.sex as ReleaseSex) : "prefer_not",
    injuries: asList(body.injuries, RELEASE_INJURIES, ["none"]),
    equipment: asList(body.equipment, RELEASE_EQUIPMENT, ["none"]),
    daysPerWeek: clampInt(body.daysPerWeek, 2, 6, 3),
    sessionMinutes: clampInt(body.sessionMinutes, 15, 60, 30),
    trainingDays: asList(body.trainingDays, RELEASE_WEEKDAYS, ["mon", "wed", "fri"]),
    otherSports: asList(body.otherSports, RELEASE_SPORTS, ["none"]),
    motivation: body.motivation,
    language,
    voiceCoach: body.voiceCoach !== false,
    reminderTime: reminder,
  };
}

export function athleteLevelFromAnswers(answers: ReleaseOnboardingAnswers): "beginner" | "intermediate" | "advanced" {
  if (answers.maxPullups >= 8 || answers.maxPushups >= 30) return "advanced";
  if (answers.maxPullups >= 1 || answers.maxPushups >= 15) return "intermediate";
  return "beginner";
}

export function projectedProgress(answers: ReleaseOnboardingAnswers): { week: number; score: number }[] {
  const start =
    answers.maxPushups * 1.2 +
    answers.maxPullups * 4 +
    answers.deadHangSec * 0.15 +
    answers.plankSec * 0.08;
  const weeklyGain = 2.4 + answers.daysPerWeek * 0.7;
  return [0, 2, 4, 6, 8].map((week) => ({
    week,
    score: Math.round(start + weeklyGain * week),
  }));
}

export function isReleaseStepId(value: unknown): value is ReleaseStepId {
  return RELEASE_STEP_IDS.includes(value as ReleaseStepId);
}

export function nextReleaseStep(step: ReleaseStepId): ReleaseStepId | null {
  const index = RELEASE_STEP_IDS.indexOf(step);
  return RELEASE_STEP_IDS[index + 1] ?? null;
}

export function previousReleaseStep(step: ReleaseStepId): ReleaseStepId | null {
  const index = RELEASE_STEP_IDS.indexOf(step);
  return index > 0 ? RELEASE_STEP_IDS[index - 1]! : null;
}

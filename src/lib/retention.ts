import { getNode } from "@/data/calisthenics-kb";
import { levelFromXp, rankTitle } from "@/lib/progress";

export type AthleteGoal = "first_pullup" | "muscle_up" | "handstand" | "daily_consistency";
export type AthleteLevel = "beginner" | "intermediate" | "advanced";
export type SetSource =
  | "voice"
  | "quick_chip"
  | "form_checker"
  | "guided"
  | "manual"
  | "pose_boss";
export type SkillProgressStatus = "locked" | "unlocked" | "mastered";
export type UsageEventType =
  | "set_logged"
  | "doubt_asked"
  | "form_checked"
  | "tutorial_viewed"
  | "translation_used"
  | "onboarding_completed"
  | "quest_completed";

export const GOALS: AthleteGoal[] = [
  "first_pullup",
  "muscle_up",
  "handstand",
  "daily_consistency",
];
export const LEVELS: AthleteLevel[] = ["beginner", "intermediate", "advanced"];
export const SET_SOURCES: SetSource[] = [
  "voice",
  "quick_chip",
  "form_checker",
  "guided",
  "manual",
  "pose_boss",
];
export const EVENT_TYPES: UsageEventType[] = [
  "set_logged",
  "doubt_asked",
  "form_checked",
  "tutorial_viewed",
  "translation_used",
  "onboarding_completed",
  "quest_completed",
];

export function dayStamp(iso: string): string {
  return iso.slice(0, 10);
}

export function shiftDay(stamp: string, days: number): string {
  const date = new Date(`${stamp}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function computeXpEarned(input: {
  reps: number;
  sets: number;
  holdSeconds: number | null;
  matchedNodeId?: string;
}): number {
  const node = input.matchedNodeId ? getNode(input.matchedNodeId) : undefined;
  const sets = Math.max(1, input.sets);
  if (node) {
    return node.xpPerSet * sets;
  }
  if (input.holdSeconds && input.holdSeconds > 0) {
    return Math.max(10, input.holdSeconds + sets * 8);
  }
  return Math.max(10, input.reps * sets * 4 + sets * 6);
}

export function rankForXp(xp: number): string {
  return rankTitle(levelFromXp(xp));
}

export function canonicalXpEarned(persistedXp: number | null | undefined, coachXp: number): number {
  return typeof persistedXp === "number" && Number.isFinite(persistedXp) ? persistedXp : coachXp;
}

export function isPersonalRecord(
  previous: { reps: number; holdSeconds: number | null }[],
  next: { reps: number; holdSeconds: number | null },
): boolean {
  if (previous.length === 0) {
    return next.reps > 0 || (next.holdSeconds ?? 0) > 0;
  }
  const bestReps = Math.max(...previous.map((entry) => entry.reps));
  const bestHold = Math.max(...previous.map((entry) => entry.holdSeconds ?? 0));
  if ((next.holdSeconds ?? 0) > 0) {
    return (next.holdSeconds ?? 0) > bestHold;
  }
  return next.reps > bestReps;
}

export function nextStreak(input: {
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  lastWorkoutDate: string | null;
  today: string;
}): {
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  usedFreeze: boolean;
} {
  if (input.lastWorkoutDate === input.today) {
    return {
      currentStreak: Math.max(1, input.currentStreak),
      longestStreak: Math.max(input.longestStreak, input.currentStreak, 1),
      streakFreezes: input.streakFreezes,
      usedFreeze: false,
    };
  }

  const yesterday = shiftDay(input.today, -1);
  if (!input.lastWorkoutDate || input.lastWorkoutDate === yesterday) {
    const currentStreak = input.lastWorkoutDate ? input.currentStreak + 1 : 1;
    return {
      currentStreak,
      longestStreak: Math.max(input.longestStreak, currentStreak),
      streakFreezes: input.streakFreezes,
      usedFreeze: false,
    };
  }

  if (input.streakFreezes > 0) {
    const currentStreak = input.currentStreak + 1;
    return {
      currentStreak,
      longestStreak: Math.max(input.longestStreak, currentStreak),
      streakFreezes: input.streakFreezes - 1,
      usedFreeze: true,
    };
  }

  return {
    currentStreak: 1,
    longestStreak: Math.max(input.longestStreak, 1),
    streakFreezes: input.streakFreezes,
    usedFreeze: false,
  };
}

export function heatmapDays(
  logs: { loggedAt: string; sets: number; xpEarned: number }[],
  today: string,
  days = 30,
): { date: string; sets: number; xp: number }[] {
  const totals = new Map<string, { sets: number; xp: number }>();
  for (const log of logs) {
    const date = dayStamp(log.loggedAt);
    const current = totals.get(date) ?? { sets: 0, xp: 0 };
    current.sets += log.sets;
    current.xp += log.xpEarned;
    totals.set(date, current);
  }
  return Array.from({ length: days }, (_, index) => {
    const date = shiftDay(today, index - (days - 1));
    const total = totals.get(date) ?? { sets: 0, xp: 0 };
    return { date, sets: total.sets, xp: total.xp };
  });
}

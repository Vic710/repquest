import { appendPersonaToSystemPrompt } from "@/lib/coachPersona";
import { languageInstruction } from "@/lib/languages";
import type { CoachPersona, ResolutionGoal } from "@/lib/userProfile";
import { getIstDateKey } from "@/lib/dateKey";
import { dayStamp, shiftDay, type AthleteGoal } from "@/lib/retention";
import type { LanguageCode } from "@/lib/types";

export const VOLUME_SETS_TARGET = 15;
export const VOLUME_REPS_TARGET = 100;
export const FORM_MASTER_TARGET = 85;
export const IRON_STREAK_TARGET = 3;
export const PLAN_FINISHER_TARGET = 3;

export const WEEKLY_QUEST_IDS = [
  "volume-boss",
  "form-master",
  "iron-streak",
  "plan-finisher",
] as const;

export type WeeklyQuestId = (typeof WEEKLY_QUEST_IDS)[number];

export interface WeeklyQuestInput {
  setsThisWeek: number;
  repsThisWeek: number;
  formChecksThisWeek: number;
  bestFormScore: number;
  currentStreak: number;
  completedPlanDaysCount: number;
  goal: AthleteGoal | string;
}

export interface WeeklyQuestCard {
  id: WeeklyQuestId;
  title: string;
  subtitle: string;
  current: number;
  target: number;
  percent: number;
  completed: boolean;
  rewardXp: number;
  badgeEmoji: string;
}

export interface WeeklyReviewStats extends WeeklyQuestInput {
  displayName: string;
  rank: string;
  xp: number;
  streakFreezes: number;
  prsThisWeek: number;
  topPrLabel: string;
  questsCleared: number;
}

export interface WeeklySetLogLike {
  reps: number;
  sets: number;
  holdSeconds: number | null;
  isNewPr: boolean;
  exerciseName: string;
  loggedAt: string;
}

export interface WeeklyFormCheckLike {
  formScore: number;
  createdAt: string;
}

const GOAL_LABELS: Record<string, string> = {
  first_pullup: "first pull-up",
  muscle_up: "muscle-up",
  handstand: "handstand",
  daily_consistency: "daily consistency",
};

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function progressPercent(current: number, target: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(target) || target <= 0) {
    return 0;
  }
  return clampPercent((Math.max(0, current) / target) * 100);
}

export function weekStartStamp(today: string): string {
  return shiftDay(today, -6);
}

export function isInCurrentWeek(iso: string, today: string): boolean {
  const stamp = dayStamp(iso);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(stamp)) {
    return false;
  }
  return stamp >= weekStartStamp(today) && stamp <= today;
}

export function totalRepsForLog(log: Pick<WeeklySetLogLike, "reps" | "sets">): number {
  const reps = Math.max(0, Math.round(log.reps));
  const sets = Math.max(1, Math.round(log.sets || 1));
  return reps * sets;
}

export function goalLabel(goal: string): string {
  return GOAL_LABELS[goal] ?? "calisthenics";
}

function volumeProgress(setsThisWeek: number, repsThisWeek: number): {
  current: number;
  target: number;
  percent: number;
  completed: boolean;
} {
  const sets = Math.max(0, setsThisWeek);
  const reps = Math.max(0, repsThisWeek);
  const completed = sets >= VOLUME_SETS_TARGET || reps >= VOLUME_REPS_TARGET;
  const setPercent = progressPercent(sets, VOLUME_SETS_TARGET);
  const repPercent = progressPercent(reps, VOLUME_REPS_TARGET);
  const leadingByReps = repPercent > setPercent;
  return {
    current: leadingByReps ? reps : sets,
    target: leadingByReps ? VOLUME_REPS_TARGET : VOLUME_SETS_TARGET,
    percent: completed ? 100 : Math.max(setPercent, repPercent),
    completed,
  };
}

export function computeWeeklyBossQuests(input: WeeklyQuestInput): WeeklyQuestCard[] {
  const setsThisWeek = Math.max(0, Number(input.setsThisWeek) || 0);
  const repsThisWeek = Math.max(0, Number(input.repsThisWeek) || 0);
  const bestFormScore = Math.max(0, Number(input.bestFormScore) || 0);
  const currentStreak = Math.max(0, Number(input.currentStreak) || 0);
  const completedPlanDaysCount = Math.max(0, Number(input.completedPlanDaysCount) || 0);
  const formChecksThisWeek = Math.max(0, Number(input.formChecksThisWeek) || 0);
  const volume = volumeProgress(setsThisWeek, repsThisWeek);
  const goal = goalLabel(String(input.goal ?? ""));

  return [
    {
      id: "volume-boss",
      title: "Volume Boss",
      subtitle: `Hit 15 sets or 100 total reps this week to push your ${goal} goal.`,
      current: volume.current,
      target: volume.target,
      percent: volume.percent,
      completed: volume.completed,
      rewardXp: 150,
      badgeEmoji: "🏋️",
    },
    {
      id: "form-master",
      title: "Form Master",
      subtitle:
        formChecksThisWeek > 0
          ? `Score 85+ on an AI Form Check. Best this week: ${Math.round(bestFormScore)}.`
          : "Score 85+ on an AI Form Check this week.",
      current: Math.round(bestFormScore),
      target: FORM_MASTER_TARGET,
      percent: progressPercent(bestFormScore, FORM_MASTER_TARGET),
      completed: bestFormScore >= FORM_MASTER_TARGET,
      rewardXp: 100,
      badgeEmoji: "🎯",
    },
    {
      id: "iron-streak",
      title: "Iron Streak",
      subtitle: "Maintain a 3-day active streak. Freeze Shield still counts as showing up.",
      current: currentStreak,
      target: IRON_STREAK_TARGET,
      percent: progressPercent(currentStreak, IRON_STREAK_TARGET),
      completed: currentStreak >= IRON_STREAK_TARGET,
      rewardXp: 120,
      badgeEmoji: "🔥",
    },
    {
      id: "plan-finisher",
      title: "Plan Finisher",
      subtitle: "Complete 3 guided 30-Day Plan sessions.",
      current: completedPlanDaysCount,
      target: PLAN_FINISHER_TARGET,
      percent: progressPercent(completedPlanDaysCount, PLAN_FINISHER_TARGET),
      completed: completedPlanDaysCount >= PLAN_FINISHER_TARGET,
      rewardXp: 140,
      badgeEmoji: "📅",
    },
  ];
}

export function countClearedQuests(quests: WeeklyQuestCard[]): number {
  return quests.filter((quest) => quest.completed).length;
}

export function topPrLabelFromLogs(logs: WeeklySetLogLike[]): string {
  if (logs.length === 0) {
    return "No PR yet";
  }
  let best = logs[0];
  for (const log of logs) {
    const bestHold = best.holdSeconds ?? 0;
    const nextHold = log.holdSeconds ?? 0;
    if (nextHold > 0 || bestHold > 0) {
      if (nextHold > bestHold) {
        best = log;
      }
      continue;
    }
    if (log.reps > best.reps) {
      best = log;
    }
  }
  if ((best.holdSeconds ?? 0) > 0) {
    return `${best.holdSeconds}s ${best.exerciseName}`;
  }
  return `${best.reps} ${best.exerciseName}`;
}

export function buildWeeklyQuestStats(input: {
  logs: WeeklySetLogLike[];
  formChecks: WeeklyFormCheckLike[];
  currentStreak: number;
  completedPlanDaysCount: number;
  goal: AthleteGoal | string;
  displayName: string;
  rank: string;
  xp: number;
  streakFreezes: number;
  today?: string;
}): WeeklyReviewStats {
  const today = input.today ?? getIstDateKey();
  const weekLogs = input.logs.filter((log) => isInCurrentWeek(log.loggedAt, today));
  const weekChecks = input.formChecks.filter((check) =>
    isInCurrentWeek(check.createdAt, today),
  );
  const setsThisWeek = weekLogs.reduce((sum, log) => sum + Math.max(0, log.sets), 0);
  const repsThisWeek = weekLogs.reduce((sum, log) => sum + totalRepsForLog(log), 0);
  const bestFormScore = weekChecks.reduce(
    (best, check) => Math.max(best, check.formScore),
    0,
  );
  const quests = computeWeeklyBossQuests({
    setsThisWeek,
    repsThisWeek,
    formChecksThisWeek: weekChecks.length,
    bestFormScore,
    currentStreak: input.currentStreak,
    completedPlanDaysCount: input.completedPlanDaysCount,
    goal: input.goal,
  });

  return {
    setsThisWeek,
    repsThisWeek,
    formChecksThisWeek: weekChecks.length,
    bestFormScore,
    currentStreak: Math.max(0, input.currentStreak),
    completedPlanDaysCount: Math.max(0, input.completedPlanDaysCount),
    goal: input.goal,
    displayName: input.displayName,
    rank: input.rank,
    xp: input.xp,
    streakFreezes: Math.max(0, input.streakFreezes),
    prsThisWeek: weekLogs.filter((log) => log.isNewPr).length,
    topPrLabel: topPrLabelFromLogs(input.logs),
    questsCleared: countClearedQuests(quests),
  };
}

function statsBlock(stats: WeeklyReviewStats): string {
  return [
    `Athlete: ${stats.displayName}`,
    `Rank: ${stats.rank} (${stats.xp} XP)`,
    `Goal: ${goalLabel(String(stats.goal))}`,
    `Sets this week: ${stats.setsThisWeek}`,
    `Reps this week: ${stats.repsThisWeek}`,
    `Form checks this week: ${stats.formChecksThisWeek}`,
    `Best form score: ${Math.round(stats.bestFormScore)}`,
    `Current streak: ${stats.currentStreak} days`,
    `Freeze shields: ${stats.streakFreezes}`,
    `Completed plan days: ${stats.completedPlanDaysCount}`,
    `PRs this week: ${stats.prsThisWeek}`,
    `Top PR: ${stats.topPrLabel}`,
    `Weekly Boss Quests cleared: ${stats.questsCleared}/4`,
  ].join("\n");
}

export function buildWeeklyReviewPrompt(
  stats: WeeklyReviewStats,
  languageCode: LanguageCode,
  persona: CoachPersona = "encouraging",
  resolutionGoal: ResolutionGoal = "first-10-pullups",
): string {
  const base = [
    "You are RepQuest, a punchy calisthenics coach writing a weekly check-in.",
    "Use ONLY the athlete stats below. Do not invent PRs, streaks, or form scores.",
    "Write 2-3 motivating sentences grounded in their real sets, reps, PRs, streak, and form score.",
    "Keep the spoken review under 380 characters so Bulbul TTS can read it.",
    languageInstruction(languageCode),
    'Return ONLY a JSON object with key reviewText.',
    "Athlete stats:",
    statsBlock(stats),
  ].join("\n");
  return appendPersonaToSystemPrompt(base, persona, resolutionGoal);
}

function fallbackCopy(
  stats: WeeklyReviewStats,
  languageCode: LanguageCode,
): string {
  const name = stats.displayName || "Athlete";
  const sets = stats.setsThisWeek;
  const reps = stats.repsThisWeek;
  const streak = stats.currentStreak;
  const form = Math.round(stats.bestFormScore);
  const quests = stats.questsCleared;
  const pr = stats.topPrLabel;

  switch (languageCode) {
    case "hi-IN":
      return `${name}, इस हफ्ते ${sets} सेट और ${reps} रेप्स। स्ट्रीक ${streak} दिन, बेस्ट फॉर्म ${form}, टॉप PR ${pr}। ${quests}/4 बॉस क्वेस्ट क्लियर — अगला सेट अभी लॉक करो।`;
    case "mr-IN":
      return `${name}, या आठवड्यात ${sets} सेट आणि ${reps} रेप्स. स्ट्रीक ${streak} दिवस, सर्वोत्तम फॉर्म ${form}, टॉप PR ${pr}. ${quests}/4 बॉस क्वेस्ट पूर्ण — पुढचा सेट आजच करा.`;
    case "ta-IN":
      return `${name}, இந்த வாரம் ${sets} செட்கள், ${reps} ரெப்கள். ஸ்ட்ரீக் ${streak} நாள், சிறந்த படிவம் ${form}, டாப் PR ${pr}. ${quests}/4 பாஸ் குவெஸ்ட் முடிந்தது — அடுத்த செட்டை இப்போதே பூட்டுங்கள்.`;
    case "te-IN":
      return `${name}, ఈ వారం ${sets} సెట్లు, ${reps} రెప్స్. స్ట్రీక్ ${streak} రోజులు, ఉత్తమ ఫామ్ ${form}, టాప్ PR ${pr}. ${quests}/4 బాస్ క్వెస్ట్‌లు పూర్తి — తదుపరి సెట్ ఇప్పుడే లాక్ చేయండి.`;
    case "bn-IN":
      return `${name}, এই সপ্তাহে ${sets} সেট আর ${reps} রেপস। স্ট্রিক ${streak} দিন, সেরা ফর্ম ${form}, টপ PR ${pr}। ${quests}/4 বস কোয়েস্ট শেষ — পরের সেট আজই লক করো।`;
    case "en-IN":
    default:
      return `${name}, this week you locked ${sets} sets and ${reps} reps. Streak ${streak} ${streak === 1 ? "day" : "days"}, best form ${form}, top PR ${pr}. ${quests}/4 Weekly Boss Quests cleared — next set, abhi.`;
  }
}

export function buildFallbackWeeklyReview(
  stats: WeeklyReviewStats,
  languageCode: LanguageCode,
): string {
  return fallbackCopy(stats, languageCode).slice(0, 380);
}

export function extractReviewText(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(trimmed.slice(start, end + 1)) as {
        reviewText?: unknown;
      };
      if (typeof parsed.reviewText === "string" && parsed.reviewText.trim()) {
        return parsed.reviewText.trim().slice(0, 380);
      }
    } catch {
      // Fall through to plain-text handling.
    }
  }
  if (trimmed.startsWith("{")) {
    return null;
  }
  return trimmed.slice(0, 380);
}

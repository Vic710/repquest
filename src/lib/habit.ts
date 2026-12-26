import { levelFromXp, rankTitle } from "@/lib/progress";

export const STARTING_XP = 980;
export const QUEST_BONUS_XP = 50;

export interface NextBestAction {
  kind: "no_zero" | "almost" | "complete";
  message: string;
  quickWinLabel: string | null;
}

export function nextBestAction(setsToday: number, dailyTargetSets: number): NextBestAction {
  const target = Math.max(1, dailyTargetSets);
  if (setsToday <= 0) {
    return {
      kind: "no_zero",
      message: "Protect your streak — 1 set away from a No-Zero Day",
      quickWinLabel: "Quick Win: 10 Push-Ups",
    };
  }
  if (setsToday < target) {
    const remaining = target - setsToday;
    return {
      kind: "almost",
      message: `Almost there — ${remaining} more set${remaining === 1 ? "" : "s"} to complete Today's Quest (+${QUEST_BONUS_XP} Bonus XP)`,
      quickWinLabel: null,
    };
  }
  return {
    kind: "complete",
    message: "Today's Quest complete — streak locked & Freeze Shield armed!",
    quickWinLabel: null,
  };
}

export function nextRankProgress(xp: number): { label: string; remaining: number; nextRank: string } {
  const level = levelFromXp(xp);
  const currentRank = rankTitle(level);
  for (let nextLevel = level + 1; nextLevel <= 12; nextLevel += 1) {
    const nextRank = rankTitle(nextLevel);
    if (nextRank !== currentRank) {
      const remaining = Math.max(0, (nextLevel - 1) * 400 - xp);
      return {
        remaining,
        nextRank,
        label: `${remaining} XP to ${nextRank}`,
      };
    }
  }
  return { remaining: 0, nextRank: currentRank, label: `${currentRank} reached` };
}

export type CelebrationKind = "pr" | "quest" | "skill" | "rank";

export function celebrationTriggers(input: {
  isNewPR: boolean;
  questCompleted: boolean;
  skillUnlocked: boolean;
  rankedUp: boolean;
}): CelebrationKind[] {
  const kinds: CelebrationKind[] = [];
  if (input.isNewPR) kinds.push("pr");
  if (input.questCompleted) kinds.push("quest");
  if (input.skillUnlocked) kinds.push("skill");
  if (input.rankedUp) kinds.push("rank");
  return kinds;
}

export function streakFromWorkoutDays(days: string[], today: string): {
  currentStreak: number;
  longestStreak: number;
} {
  const unique = [...new Set(days)].sort();
  if (unique.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let index = 1; index < unique.length; index += 1) {
    const previous = Date.parse(`${unique[index - 1]}T00:00:00.000Z`);
    const current = Date.parse(`${unique[index]}T00:00:00.000Z`);
    if (current - previous === 86_400_000) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }

  const last = unique[unique.length - 1]!;
  const yesterday = new Date(`${today}T00:00:00.000Z`);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayStamp = yesterday.toISOString().slice(0, 10);
  if (last !== today && last !== yesterdayStamp) {
    return { currentStreak: 0, longestStreak: longest };
  }

  let currentStreak = 1;
  for (let index = unique.length - 1; index > 0; index -= 1) {
    const later = Date.parse(`${unique[index]}T00:00:00.000Z`);
    const earlier = Date.parse(`${unique[index - 1]}T00:00:00.000Z`);
    if (later - earlier !== 86_400_000) break;
    currentStreak += 1;
  }
  return { currentStreak, longestStreak: Math.max(longest, currentStreak) };
}

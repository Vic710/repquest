import { buildAthleteSnapshot } from "@/lib/athlete-state";
import {
  ensureProfile,
  listAllSetLogs,
  setLogPrFlag,
  updateProfile,
} from "@/lib/db";
import { getIstDateKey } from "@/lib/dateKey";
import { dayStamp, isPersonalRecord, rankForXp } from "@/lib/retention";
import {
  QUEST_BONUS_XP,
  STARTING_XP,
  streakFromWorkoutDays,
} from "@/lib/habit";
import { activityDaysFromLogsAndCheckIns } from "@/lib/checkIn";
import { listCheckIns } from "@/lib/checkInDb";

export function recomputeAthleteFromLogs(userId: string) {
  const profile = ensureProfile(userId);
  const logs = listAllSetLogs(userId);
  const bestByExercise = new Map<string, { reps: number; holdSeconds: number | null }[]>();

  for (const log of logs) {
    const previous = bestByExercise.get(log.exerciseName) ?? [];
    const isNewPr = isPersonalRecord(previous, {
      reps: log.reps,
      holdSeconds: log.holdSeconds,
    });
    if (isNewPr !== log.isNewPr) {
      setLogPrFlag(userId, log.id, isNewPr);
    }
    previous.push({ reps: log.reps, holdSeconds: log.holdSeconds });
    bestByExercise.set(log.exerciseName, previous);
  }

  const setsByDay = new Map<string, number>();
  for (const log of logs) {
    const day = dayStamp(log.loggedAt);
    setsByDay.set(day, (setsByDay.get(day) ?? 0) + log.sets);
  }
  const questDays = [...setsByDay.values()].filter(
    (sets) => sets >= profile.dailyTargetSets,
  ).length;
  const xp =
    STARTING_XP +
    logs.reduce((sum, log) => sum + log.xpEarned, 0) +
    questDays * QUEST_BONUS_XP;
  const today = getIstDateKey();
  const streak = streakFromWorkoutDays(
    activityDaysFromLogsAndCheckIns(
      logs.map((log) => dayStamp(log.loggedAt)),
      listCheckIns(userId, 400),
    ),
    today,
  );

  updateProfile(userId, {
    xp,
    rank: rankForXp(xp),
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
  });

  return buildAthleteSnapshot(userId);
}

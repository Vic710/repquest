import {
  DEFAULT_CURRENT_NODES,
  getNode,
} from "@/data/calisthenics-kb";
import {
  ensureProfile,
  listFormChecks,
  listSetLogs,
  listSkillProgress,
  countUsageEventsByType,
  type AthleteProfile,
  type FormCheckRecord,
  type SetLogRecord,
} from "@/lib/db";
import type { UserProfile } from "@/lib/userProfile";
import { ensureUserProfile } from "@/lib/userProfileDb";
import { getIstDateKey } from "@/lib/dateKey";
import { checkInSummary } from "@/lib/checkInDb";
import type { DailyCheckIn } from "@/lib/checkIn";
import { dayStamp, heatmapDays } from "@/lib/retention";
import type { LoggedSet, PlayerState, SkillTrack } from "@/lib/types";

export type { UserProfile } from "@/lib/userProfile";

export interface AthleteSnapshot {
  profile: AthleteProfile;
  userProfile: UserProfile;
  player: PlayerState;
  todaySets: SetLogRecord[];
  heatmap: { date: string; sets: number; xp: number }[];
  personalRecords: {
    exerciseName: string;
    bestReps: number;
    bestHoldSeconds: number;
    bestXp: number;
  }[];
  formHistory: FormCheckRecord[];
  skillProgress: Record<string, string>;
  journey: {
    totalSessions: number;
    voiceLogs: number;
    formChecks: number;
    doubtsSolved: number;
    languagesUsed: string[];
  };
  recentLogs: SetLogRecord[];
  /** Up to 200 logs for progress charts and PR aggregation. */
  progressLogs: SetLogRecord[];
  completedDays: number[];
  dailyCheckIn?: {
    today: DailyCheckIn | null;
    restDaysUsed: number;
    restDaysRemaining: number;
    restDayCap: number;
    recent: DailyCheckIn[];
  };
}

export function buildAthleteSnapshot(userId: string): AthleteSnapshot {
  const profile = ensureProfile(userId);
  const userProfile = ensureUserProfile(userId);
  if (profile.onboardingCompleted !== userProfile.onboardingCompleted) {
    profile.onboardingCompleted = userProfile.onboardingCompleted;
  }
  const logs = listSetLogs(userId, 200);
  const formHistory = listFormChecks(userId, 40);
  const skills = listSkillProgress(userId);
  const today = getIstDateKey();

  const masteredNodeIds = skills
    .filter((entry) => entry.status === "mastered")
    .map((entry) => entry.nodeId);
  const currentNodeByTrack = { ...DEFAULT_CURRENT_NODES };
  for (const track of Object.keys(DEFAULT_CURRENT_NODES) as SkillTrack[]) {
    const unlocked = skills.find((entry) => {
      const node = getNode(entry.nodeId);
      return node?.track === track && entry.status === "unlocked";
    });
    if (unlocked) {
      currentNodeByTrack[track] = unlocked.nodeId;
    }
  }

  const loggedSets: LoggedSet[] = logs.slice(0, 40).map((log) => ({
    id: log.id,
    at: log.loggedAt,
    exercise: log.exerciseName,
    reps: log.reps,
    sets: log.sets,
    holdSeconds: log.holdSeconds,
    xpEarned: log.xpEarned,
    formNote: log.coachCue,
    matchedNodeId: log.exerciseId,
    transcript: log.transcript,
  }));

  const records = new Map<
    string,
    { exerciseName: string; bestReps: number; bestHoldSeconds: number; bestXp: number }
  >();
  for (const log of logs) {
    const current = records.get(log.exerciseName) ?? {
      exerciseName: log.exerciseName,
      bestReps: 0,
      bestHoldSeconds: 0,
      bestXp: 0,
    };
    current.bestReps = Math.max(current.bestReps, log.reps);
    current.bestHoldSeconds = Math.max(current.bestHoldSeconds, log.holdSeconds ?? 0);
    current.bestXp = Math.max(current.bestXp, log.xpEarned);
    records.set(log.exerciseName, current);
  }

  const languagesUsed = [
    ...new Set(logs.map((log) => log.languageCode).filter(Boolean)),
  ];

  return {
    profile,
    userProfile,
    player: {
      xp: profile.xp,
      streak: profile.currentStreak,
      lastWorkoutDate: logs[0] ? dayStamp(logs[0].loggedAt) : null,
      language: profile.preferredLanguage,
      loggedSets,
      masteredNodeIds,
      currentNodeByTrack,
      streakFreeze: profile.streakFreezes > 0,
    },
    todaySets: logs.filter((log) => dayStamp(log.loggedAt) === today),
    heatmap: heatmapDays(logs, today),
    personalRecords: [...records.values()].sort((a, b) => b.bestReps - a.bestReps),
    formHistory,
    skillProgress: Object.fromEntries(skills.map((entry) => [entry.nodeId, entry.status])),
    journey: {
      totalSessions: new Set(logs.map((log) => dayStamp(log.loggedAt))).size,
      voiceLogs: logs.filter((log) => log.source === "voice").length,
      formChecks: formHistory.length,
      doubtsSolved: countUsageEventsByType(userId, "doubt_asked"),
      languagesUsed,
    },
    recentLogs: logs.slice(0, 20),
    progressLogs: logs,
    completedDays: profile.completedPlanDays,
    dailyCheckIn: checkInSummary(userId, today),
  };
}

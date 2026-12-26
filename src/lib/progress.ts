import {
  DEFAULT_CURRENT_NODES,
  DEFAULT_MASTERED_NODES,
  getNode,
} from "@/data/calisthenics-kb";
import type {
  CoachSetResult,
  LoggedSet,
  PlayerState,
  SkillTrack,
} from "@/lib/types";

export const STORAGE_KEY = "repquest.player.v1";

export const DEFAULT_PLAYER: PlayerState = {
  xp: 980,
  streak: 0,
  lastWorkoutDate: null,
  language: "en-IN",
  loggedSets: [],
  masteredNodeIds: [...DEFAULT_MASTERED_NODES],
  currentNodeByTrack: { ...DEFAULT_CURRENT_NODES },
  streakFreeze: false,
};

export function todayStamp(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function levelFromXp(xp: number): number {
  return Math.max(1, Math.floor(xp / 400) + 1);
}

export function rankTitle(level: number): string {
  if (level >= 12) return "Calisthenics Master";
  if (level >= 9) return "Obsidian Athlete";
  if (level >= 6) return "Steel Adept";
  if (level >= 4) return "Bronze Striker";
  return "Iron Initiate";
}

export const RANK_LADDER = [
  "Iron Initiate",
  "Bronze Striker",
  "Steel Adept",
  "Obsidian Athlete",
  "Calisthenics Master",
] as const;

export function xpIntoLevel(xp: number): { current: number; needed: number } {
  return { current: xp % 400, needed: 400 };
}

export function applySetLog(
  state: PlayerState,
  result: CoachSetResult,
  transcript: string,
): PlayerState {
  const logged: LoggedSet = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    at: new Date().toISOString(),
    exercise: result.exercise,
    reps: result.reps,
    sets: result.sets,
    holdSeconds: result.holdSeconds,
    xpEarned: result.xpEarned,
    formNote: result.formNote,
    matchedNodeId: result.matchedNodeId,
    transcript,
  };

  const today = todayStamp();
  const yesterday = todayStamp(new Date(Date.now() - 86_400_000));
  let streak = state.streak;
  if (state.lastWorkoutDate !== today) {
    streak =
      state.lastWorkoutDate === yesterday || state.streakFreeze
        ? Math.max(1, state.streak + (state.lastWorkoutDate === today ? 0 : 1))
        : 1;
  }

  const next: PlayerState = {
    ...state,
    xp: state.xp + result.xpEarned,
    streak,
    lastWorkoutDate: today,
    loggedSets: [logged, ...state.loggedSets].slice(0, 40),
  };

  const node = getNode(result.matchedNodeId);
  if (!node) {
    return next;
  }

  const completedSets = next.loggedSets
    .filter((entry) => entry.matchedNodeId === node.id)
    .reduce((sum, entry) => sum + entry.sets, 0);

  const hitTarget = node.targetHoldSeconds
    ? (result.holdSeconds ?? 0) >= node.targetHoldSeconds &&
      completedSets >= node.targetSets
    : result.reps >= (node.targetReps ?? 0) && completedSets >= node.targetSets;

  if ((result.unlockedNext || hitTarget) && node.nextNodeId) {
    const mastered = new Set(next.masteredNodeIds);
    mastered.add(node.id);
    next.masteredNodeIds = [...mastered];
    next.currentNodeByTrack = {
      ...next.currentNodeByTrack,
      [node.track]: node.nextNodeId,
    };
  }

  return next;
}

export function nodeStatus(
  state: PlayerState,
  track: SkillTrack,
  nodeId: string,
): "mastered" | "current" | "locked" {
  if (state.masteredNodeIds.includes(nodeId)) {
    return "mastered";
  }
  if (state.currentNodeByTrack[track] === nodeId) {
    return "current";
  }
  return "locked";
}

export function loadPlayer(): PlayerState {
  if (typeof window === "undefined") {
    return DEFAULT_PLAYER;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PLAYER;
    }
    const parsed = JSON.parse(raw) as Partial<PlayerState>;
    return {
      ...DEFAULT_PLAYER,
      ...parsed,
      currentNodeByTrack: {
        ...DEFAULT_CURRENT_NODES,
        ...parsed.currentNodeByTrack,
      },
      masteredNodeIds: parsed.masteredNodeIds ?? DEFAULT_PLAYER.masteredNodeIds,
      loggedSets: parsed.loggedSets ?? [],
      streakFreeze: parsed.streakFreeze ?? false,
    };
  } catch {
    return DEFAULT_PLAYER;
  }
}

export function savePlayer(state: PlayerState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function resetPlayer(): PlayerState {
  window.localStorage.removeItem(STORAGE_KEY);
  return DEFAULT_PLAYER;
}

export type SevenDayBar = {
  date: string;
  label: string;
  repVolume: number;
  active: boolean;
};

export type ProgressLogSlice = {
  loggedAt: string;
  exerciseName: string;
  reps: number;
  sets: number;
  holdSeconds?: number | null;
  verified?: boolean;
  formScore?: number | null;
};

function shortWeekday(stamp: string): string {
  const day = new Date(`${stamp}T12:00:00.000Z`).getUTCDay();
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][day] ?? stamp.slice(5);
}

/** Daily rep volume (reps × sets) for the trailing 7 calendar days. */
export function sevenDayConsistencyVolume(
  logs: ProgressLogSlice[],
  todayStamp = new Date().toISOString().slice(0, 10),
): SevenDayBar[] {
  const totals = new Map<string, number>();
  for (const log of logs) {
    const date = log.loggedAt.slice(0, 10);
    totals.set(date, (totals.get(date) ?? 0) + log.reps * Math.max(1, log.sets));
  }

  const bars: SevenDayBar[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const date = shiftDayUtc(todayStamp, offset);
    const repVolume = totals.get(date) ?? 0;
    bars.push({
      date,
      label: shortWeekday(date),
      repVolume,
      active: repVolume > 0,
    });
  }
  return bars;
}

function shiftDayUtc(stamp: string, days: number): string {
  const date = new Date(`${stamp}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type ExercisePrSummary = {
  exerciseName: string;
  bestSetReps: number;
  bestHoldSeconds: number;
  lifetimeReps: number;
  lifetimeHoldSeconds: number;
  sessionCount: number;
  verifiedCount: number;
  bestFormScore: number;
};

/** Subtitle line under a PR card headline in Progress analytics. */
export function formatExercisePrDetail(record: ExercisePrSummary): string {
  const sets = `${record.sessionCount} ${record.sessionCount === 1 ? "set" : "sets"} logged`;
  const verified =
    record.verifiedCount > 0
      ? ` · ${record.verifiedCount} verified · best form ${record.bestFormScore}%`
      : "";

  if (record.lifetimeReps === 0 && record.lifetimeHoldSeconds > 0) {
    return `${record.lifetimeHoldSeconds}s total hold · ${sets}${verified}`;
  }

  const repLine = `${record.lifetimeReps.toLocaleString()} lifetime reps · ${sets}`;
  if (record.lifetimeHoldSeconds > 0) {
    return `${repLine} · ${record.lifetimeHoldSeconds}s total hold${verified}`;
  }
  return `${repLine}${verified}`;
}

/** Local browser date/time for a recent workout row. */
export function formatRecentWorkoutLogTime(iso: string): string {
  const when = new Date(iso);
  if (Number.isNaN(when.getTime())) {
    return iso.slice(0, 16).replace("T", " ");
  }
  const day = when.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const time = when.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${day} · ${time}`;
}

/** Per-exercise PR board from persisted set logs. */
export function buildExercisePrBoard(logs: ProgressLogSlice[]): ExercisePrSummary[] {
  const byExercise = new Map<string, ExercisePrSummary>();

  for (const log of logs) {
    const exerciseName = log.exerciseName.trim() || "Workout";
    const sets = Math.max(1, log.sets);
    const holdSec = log.holdSeconds ?? 0;
    const current = byExercise.get(exerciseName) ?? {
      exerciseName,
      bestSetReps: 0,
      bestHoldSeconds: 0,
      lifetimeReps: 0,
      lifetimeHoldSeconds: 0,
      sessionCount: 0,
      verifiedCount: 0,
      bestFormScore: 0,
    };
    current.sessionCount += 1;
    current.lifetimeReps += log.reps * sets;
    current.lifetimeHoldSeconds += holdSec * sets;
    current.bestSetReps = Math.max(current.bestSetReps, log.reps);
    current.bestHoldSeconds = Math.max(current.bestHoldSeconds, holdSec);
    if (log.verified) {
      current.verifiedCount += 1;
      if (log.formScore != null) {
        current.bestFormScore = Math.max(current.bestFormScore, log.formScore);
      }
    }
    byExercise.set(exerciseName, current);
  }

  return [...byExercise.values()].sort((a, b) => b.lifetimeReps - a.lifetimeReps);
}

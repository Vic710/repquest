import { getNode } from "@/data/calisthenics-kb";
import { getIstDateKey } from "@/lib/dateKey";
import type { LanguageCode } from "@/lib/types";
import type { SkillTrack } from "@/lib/types";

export const WEEKLY_PILLARS: SkillTrack[] = ["push", "pull", "legs", "core", "skills"];

export interface WeeklyRecapLog {
  loggedAt: string;
  exerciseId: string;
  exerciseName: string;
  reps: number;
  sets: number;
  holdSeconds: number | null;
  verified?: boolean;
  isNewPr?: boolean;
}

export type PillarCounts = Record<SkillTrack, number>;

export interface WeeklyRecap {
  windowStart: string;
  windowEnd: string;
  totalSets: number;
  totalReps: number;
  totalHoldSec: number;
  activeDays: number;
  verifiedSets: number;
  pillarCounts: PillarCounts;
  strongestPillar: SkillTrack | null;
  neglectedPillar: SkillTrack | null;
  topPrLabel: string | null;
}

export interface WeeklyBrief {
  win: string;
  balance: string;
  nextFocus: string;
}

function localDayStamp(date: Date): string {
  return getIstDateKey(date);
}

function emptyPillarCounts(): PillarCounts {
  return { push: 0, pull: 0, legs: 0, core: 0, skills: 0 };
}

const PULL_HANG_IDS = new Set([
  "pull-dead-hang",
  "dead-hang",
  "scap-pull",
  "pull-scapular",
  "web-dead-hang",
  "web-scap-pull",
]);

export function pillarForLog(log: WeeklyRecapLog): SkillTrack {
  const node = getNode(log.exerciseId);
  if (node) return node.track;
  if (PULL_HANG_IDS.has(log.exerciseId)) return "pull";

  const name = log.exerciseName.toLowerCase();
  if (name.includes("dead hang") || name.includes("scapular pull")) return "pull";
  if (name.includes("pull") || name.includes("chin") || name.includes("row")) return "pull";
  if (name.includes("push") || name.includes("dip") || name.includes("press")) return "push";
  if (
    name.includes("squat") ||
    name.includes("lunge") ||
    name.includes("pistol") ||
    name.includes("leg")
  ) {
    return "legs";
  }
  if (
    name.includes("plank") ||
    name.includes("hollow") ||
    name.includes("core") ||
    name.includes("sit-up") ||
    name.includes("sit up")
  ) {
    return "core";
  }
  if (
    name.includes("handstand") ||
    name.includes("muscle") ||
    name.includes("skill") ||
    name.includes("l-sit") ||
    name.includes("lsit") ||
    name.includes("lever")
  ) {
    return "skills";
  }
  return "core";
}

function logsInLocalWeek(logs: WeeklyRecapLog[], now: Date): WeeklyRecapLog[] {
  const allowed = new Set<string>();
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(now);
    day.setHours(12, 0, 0, 0);
    day.setDate(day.getDate() - offset);
    allowed.add(localDayStamp(day));
  }
  return logs.filter((log) => {
    const stamp = localDayStamp(new Date(log.loggedAt));
    return allowed.has(stamp);
  });
}

function computeTopPrLabel(logs: WeeklyRecapLog[]): string | null {
  if (logs.length === 0) return null;
  const flagged = logs.filter((log) => log.isNewPr);
  const candidates = flagged.length > 0 ? flagged : logs;

  let best: { label: string; score: number } | null = null;
  for (const log of candidates) {
    const hold = log.holdSeconds ?? 0;
    if (hold > 0) {
      const score = hold;
      const label = `${hold}s ${log.exerciseName}`;
      if (!best || score > best.score) best = { label, score };
      continue;
    }
    const score = log.reps;
    if (score <= 0) continue;
    const label = `${score} reps ${log.exerciseName}`;
    if (!best || score > best.score) best = { label, score };
  }
  return best?.label ?? null;
}

function resolvePillarLeaders(counts: PillarCounts, totalSets: number): {
  strongest: SkillTrack | null;
  neglected: SkillTrack | null;
} {
  if (totalSets === 0) {
    return { strongest: null, neglected: null };
  }

  let strongest: SkillTrack = "push";
  let max = -1;
  let min = Number.POSITIVE_INFINITY;
  let neglected: SkillTrack = "push";

  for (const pillar of WEEKLY_PILLARS) {
    const value = counts[pillar];
    if (value > max) {
      max = value;
      strongest = pillar;
    }
    if (value < min) {
      min = value;
      neglected = pillar;
    }
  }

  const untouched = WEEKLY_PILLARS.find((pillar) => counts[pillar] === 0);
  if (untouched && WEEKLY_PILLARS.some((pillar) => counts[pillar] > 0)) {
    neglected = untouched;
  }

  return { strongest, neglected };
}

export function computeWeeklyRecap(logs: WeeklyRecapLog[], now = new Date()): WeeklyRecap {
  const windowEnd = localDayStamp(now);
  const start = new Date(now);
  start.setDate(start.getDate() - 6);
  const windowStart = localDayStamp(start);

  const weekLogs = logsInLocalWeek(logs, now);
  const activeDaySet = new Set<string>();
  const pillarCounts = emptyPillarCounts();

  let totalSets = 0;
  let totalReps = 0;
  let totalHoldSec = 0;
  let verifiedSets = 0;

  for (const log of weekLogs) {
    const sets = Math.max(1, log.sets);
    totalSets += sets;
    totalReps += log.reps * sets;
    totalHoldSec += (log.holdSeconds ?? 0) * sets;
    if (log.verified) verifiedSets += sets;
    activeDaySet.add(localDayStamp(new Date(log.loggedAt)));
    pillarCounts[pillarForLog(log)] += sets;
  }

  const { strongest, neglected } = resolvePillarLeaders(pillarCounts, totalSets);

  return {
    windowStart,
    windowEnd,
    totalSets,
    totalReps,
    totalHoldSec,
    activeDays: activeDaySet.size,
    verifiedSets,
    pillarCounts,
    strongestPillar: totalSets === 0 ? null : strongest,
    neglectedPillar: totalSets === 0 ? null : neglected,
    topPrLabel: computeTopPrLabel(weekLogs),
  };
}

const PILLAR_LABEL: Record<SkillTrack, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
  core: "Core",
  skills: "Skills",
};

/** Hard cap for `/api/coach` body text (API allows 500; stay safely under). */
export const WEEKLY_COACH_PROMPT_MAX_CHARS = 450;

const COACH_LANG_HINT: Record<LanguageCode, string> = {
  "en-IN": "Reply in English or Hinglish.",
  "hi-IN": "Reply in Hindi (Devanagari).",
  "mr-IN": "Reply in Marathi (Devanagari).",
  "ta-IN": "Reply in Tamil.",
  "te-IN": "Reply in Telugu.",
  "bn-IN": "Reply in Bengali.",
};

function truncateCoachPrompt(text: string, max = WEEKLY_COACH_PROMPT_MAX_CHARS): string {
  if (text.length <= max) return text;
  return text.slice(0, Math.max(0, max - 1)).trimEnd() + "…";
}

function formatPillarList(pillars: SkillTrack[]): string {
  const labels = pillars.map((pillar) => PILLAR_LABEL[pillar]);
  if (labels.length <= 1) return labels[0] ?? "";
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  return `${labels.slice(0, -1).join(", ")}, and ${labels[labels.length - 1]}`;
}

function pillarsTiedAtTop(counts: PillarCounts): SkillTrack[] {
  const max = Math.max(...WEEKLY_PILLARS.map((pillar) => counts[pillar]));
  if (max <= 0) return [];
  return WEEKLY_PILLARS.filter((pillar) => counts[pillar] === max);
}

export function buildDeterministicWeeklyBrief(recap: WeeklyRecap): WeeklyBrief {
  if (recap.totalSets === 0) {
    return {
      win: "You have a clean slate this week — one honest session starts the streak.",
      balance: "Every pillar (push, pull, legs, core, skills) is waiting for its first set.",
      nextFocus: "Log a single set today; the Progress tab will chart the momentum from there.",
    };
  }

  const win = recap.topPrLabel
    ? `Standout: ${recap.topPrLabel} in the last seven days.`
    : `${recap.totalSets} sets across ${recap.activeDays} active day${recap.activeDays === 1 ? "" : "s"} — volume is building.`;

  const strongest = recap.strongestPillar
    ? PILLAR_LABEL[recap.strongestPillar]
    : "Training";
  const neglected = recap.neglectedPillar
    ? PILLAR_LABEL[recap.neglectedPillar]
    : "another pillar";
  const tiedTop = pillarsTiedAtTop(recap.pillarCounts);
  const neglectedZero =
    recap.neglectedPillar != null && recap.pillarCounts[recap.neglectedPillar] === 0;

  let balance: string;
  if (tiedTop.length > 1) {
    const eachCount = recap.pillarCounts[tiedTop[0]!]!;
    const tiedLine = `Balanced across ${formatPillarList(tiedTop)} (${eachCount} set${eachCount === 1 ? "" : "s"} each)`;
    if (neglectedZero) {
      balance = `${tiedLine}; ${neglected} has not had a set yet.`;
    } else if (recap.neglectedPillar && !tiedTop.includes(recap.neglectedPillar)) {
      balance = `${tiedLine}; ${neglected} stayed lighter this week.`;
    } else {
      balance = `${tiedLine}.`;
    }
  } else if (neglectedZero) {
    balance = `${strongest} carried most of the work; ${neglected} did not get a set yet.`;
  } else {
    balance = `${strongest} led the week while ${neglected} stayed lighter — normal if you were prioritizing one skill.`;
  }

  const verifyNote =
    recap.verifiedSets > 0
      ? ` Keep leaning on video-verified sets (${recap.verifiedSets} this week) for trustworthy PRs.`
      : "";

  const nextFocus = recap.neglectedPillar
    ? `Next week, open with one quality set for ${neglected} before repeating your ${strongest} work.${verifyNote}`
    : `Next week, repeat this rhythm and add one heavier top set on your main lift.${verifyNote}`;

  return { win, balance, nextFocus };
}

function formatPillarCountsReadable(counts: PillarCounts): string {
  return WEEKLY_PILLARS.map((pillar) => `${PILLAR_LABEL[pillar]} ${counts[pillar]}`).join(
    ", ",
  );
}

const WEEKLY_BRIEF_PLACEHOLDERS = new Set([
  "...",
  "…",
  "tbd",
  "n/a",
  "na",
  "none",
  "todo",
  "placeholder",
]);

/** Rejects empty, stub, or schema-echo placeholder weekly brief fields. */
export function isValidWeeklyBriefField(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length < 15) return false;
  if (/^\.{2,}$/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  if (WEEKLY_BRIEF_PLACEHOLDERS.has(lower)) return false;
  if (lower === trimmed && trimmed.length <= 3) return false;
  return true;
}

export function weeklyBriefFromJsonFields(raw: Record<string, unknown> | null): WeeklyBrief | null {
  if (!raw) return null;
  const win = String(raw.win ?? "").trim();
  const balance = String(raw.balance ?? "").trim();
  const nextFocus = String(raw.nextFocus ?? raw.next_focus ?? "").trim();
  if (
    !isValidWeeklyBriefField(win) ||
    !isValidWeeklyBriefField(balance) ||
    !isValidWeeklyBriefField(nextFocus)
  ) {
    return null;
  }
  return { win, balance, nextFocus };
}

export function buildWeeklyBriefCoachPrompt(
  recap: WeeklyRecap,
  language: LanguageCode,
): string {
  const c = recap.pillarCounts;
  const pillarsReadable = formatPillarCountsReadable(c);
  const prRaw = recap.topPrLabel ?? "none";
  const pr =
    prRaw.length > 48 ? `${prRaw.slice(0, 47).trimEnd()}…` : prRaw;
  const top =
    pillarsTiedAtTop(c).length > 1
      ? `tied ${formatPillarList(pillarsTiedAtTop(c))}`
      : recap.strongestPillar
        ? PILLAR_LABEL[recap.strongestPillar]
        : "n/a";
  const light = recap.neglectedPillar ? PILLAR_LABEL[recap.neglectedPillar] : "n/a";

  const prompt = [
    "7-day stats only (do not invent numbers).",
    COACH_LANG_HINT[language],
    `Active days ${recap.activeDays}/7; sets ${recap.totalSets}; reps ${recap.totalReps}; hold ${recap.totalHoldSec}s; verified ${recap.verifiedSets}.`,
    `Pillars (sets): ${pillarsReadable}. PR: ${pr}. Strongest: ${top}. Lightest: ${light}.`,
  ].join(" ");

  return truncateCoachPrompt(prompt);
}

function extractLabeledField(
  text: string,
  label: string,
  untilLabels: string[],
): string | null {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (untilLabels.length === 0) {
    const end = new RegExp(`${escaped}:\\s*([\\s\\S]*)$`, "i");
    const tail = end.exec(text);
    return tail?.[1]?.trim().replace(/\s+/g, " ") ?? null;
  }
  const until = untilLabels.map((item) => item.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const re = new RegExp(`${escaped}:\\s*([\\s\\S]*?)(?=\\s+(?:${until}):)`, "i");
  const match = re.exec(text);
  if (!match) return null;
  return match[1].trim().replace(/\s+/g, " ");
}

export function parseCoachBriefAnswer(answer: string): WeeklyBrief | null {
  const normalized = answer.replace(/\r\n/g, "\n").trim();
  const win = extractLabeledField(normalized, "Win", ["Balance"]);
  const balance = extractLabeledField(normalized, "Balance", ["Next focus", "Next week focus"]);
  const nextFocus =
    extractLabeledField(normalized, "Next focus", []) ??
    extractLabeledField(normalized, "Next week focus", []);
  if (!win || !balance || !nextFocus) return null;
  return { win, balance, nextFocus };
}

export function formatVolumeLabel(recap: WeeklyRecap): string {
  const parts: string[] = [];
  if (recap.totalReps > 0) parts.push(`${recap.totalReps} reps`);
  if (recap.totalHoldSec > 0) parts.push(`${recap.totalHoldSec}s`);
  return parts.length > 0 ? parts.join(" · ") : "0";
}

export function pillarLabel(track: SkillTrack): string {
  return PILLAR_LABEL[track];
}
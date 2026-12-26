import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { languageInstruction } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

export const EXCUSE_PATTERNS = ["later", "fatigue", "time", "mood", "soreness"] as const;
export type ExcusePattern = (typeof EXCUSE_PATTERNS)[number];

export interface ExcusePresetChip {
  label: string;
  pattern: ExcusePattern;
  languageCode: LanguageCode;
}

export const EXCUSE_PRESET_CHIPS: ExcusePresetChip[] = [
  { label: "Kal se", pattern: "later", languageCode: "hi-IN" },
  { label: "Thak gaya", pattern: "fatigue", languageCode: "hi-IN" },
  { label: "Bas 5 min hai", pattern: "time", languageCode: "hi-IN" },
  { label: "Mood nahi hai", pattern: "mood", languageCode: "hi-IN" },
  { label: "Sore today", pattern: "soreness", languageCode: "en-IN" },
];

export interface ExcuseMicroQuest {
  exerciseId: string;
  exerciseName: string;
  targetReps?: number;
  holdSeconds?: number;
  label: string;
}

export interface ExcuseDestroyerResponse {
  excuseHeard: string;
  pattern: ExcusePattern;
  reframe: string;
  microQuest: ExcuseMicroQuest;
  spokenReply: string;
  languageCode: string;
  source: "sarvam" | "fallback";
}

const PATTERN_LABEL: Record<ExcusePattern, string> = {
  later: "Later",
  fatigue: "Fatigue",
  time: "Short on time",
  mood: "Low mood",
  soreness: "Soreness",
};

export function excusePatternLabel(pattern: ExcusePattern): string {
  return PATTERN_LABEL[pattern];
}

const STUB_RE = /(\.\.\.|…|TODO|TBD|placeholder|lorem ipsum|<\s*insert)/i;

function isNonEmptyLine(value: unknown, min = 8): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (trimmed.length < min) return false;
  if (STUB_RE.test(trimmed)) return false;
  return true;
}

export function isValidExcuseResponse(raw: unknown): raw is ExcuseDestroyerResponse {
  if (!raw || typeof raw !== "object") return false;
  const data = raw as Record<string, unknown>;
  const pattern = data.pattern;
  if (!EXCUSE_PATTERNS.includes(pattern as ExcusePattern)) return false;
  if (!isNonEmptyLine(data.excuseHeard, 2)) return false;
  if (!isNonEmptyLine(data.reframe, 12)) return false;
  if (!isNonEmptyLine(data.spokenReply, 8)) return false;
  const quest = data.microQuest;
  if (!quest || typeof quest !== "object") return false;
  const mq = quest as Record<string, unknown>;
  if (!isNonEmptyLine(mq.exerciseId, 2)) return false;
  if (!isNonEmptyLine(mq.exerciseName, 2)) return false;
  if (!isNonEmptyLine(mq.label, 6)) return false;
  const reps = mq.targetReps;
  const hold = mq.holdSeconds;
  const hasReps = typeof reps === "number" && reps > 0;
  const hasHold = typeof hold === "number" && hold > 0;
  if (!hasReps && !hasHold) return false;
  return true;
}

export function inferExcusePattern(excuse: string, hint?: ExcusePattern): ExcusePattern {
  if (hint) return hint;
  const text = excuse.toLowerCase();
  if (/kal\s*se|tomorrow|later|baad\s*me|next week/.test(text)) return "later";
  if (/thak|tired|fatigue|exhaust|energy\s*nahi/.test(text)) return "fatigue";
  if (/5\s*min|time|busy|late|jaldi|minutes/.test(text)) return "time";
  if (/mood|man\s*nahi|motivation|feel\s*off/.test(text)) return "mood";
  if (/sore|pain|dard|stiff|tight/.test(text)) return "soreness";
  return "later";
}

export function isLatinHinglishChipExcuse(excuse: string): boolean {
  const trimmed = excuse.trim();
  return EXCUSE_PRESET_CHIPS.some(
    (chip) =>
      chip.languageCode === "hi-IN" &&
      chip.label.localeCompare(trimmed, undefined, { sensitivity: "accent" }) === 0,
  );
}

export function microQuestTargetLine(quest: ExcuseMicroQuest): string {
  if (quest.holdSeconds != null && quest.holdSeconds > 0) {
    return `${quest.holdSeconds}s hold · 2-min streak saver`;
  }
  const reps = quest.targetReps ?? 0;
  return `${reps} reps · 2-min streak saver`;
}

export function microQuestTitle(quest: ExcuseMicroQuest): string {
  return quest.exerciseName.trim();
}

export function buildExcuseDestroyerPrompt(
  excuse: string,
  languageCode: LanguageCode,
  persona?: string,
  options?: { romanHinglish?: boolean },
): string {
  const personaLine = persona?.trim()
    ? `Coach tone: ${persona.trim()} — warm, direct, zero guilt.`
    : "Coach tone: warm, direct, zero guilt.";
  return [
    "You are RepQuest Excuse Destroyer. The athlete shared an excuse for skipping training today.",
    "Name the pattern without shaming. Reframe in at most two warm sentences.",
    "Propose one streak-saving micro-quest that takes about two minutes (low reps or a short hold).",
    "Return only a JSON object with these keys: excuseHeard, pattern, reframe, microQuest, spokenReply, languageCode.",
    "pattern must be one of: later, fatigue, time, mood, soreness.",
    "microQuest must be an object with exerciseId, exerciseName, label, and either targetReps or holdSeconds.",
    "microQuest.label must be a short target cue only (sets/reps/tempo) — do NOT repeat exerciseName in label.",
    "spokenReply is a short Bulbul-friendly line to speak aloud (under 220 characters).",
    options?.romanHinglish
      ? "The athlete wrote in Latin/Roman Hinglish — write spokenReply in natural Roman Hinglish (Latin script), not Devanagari."
      : null,
    "Use real exercise names from calisthenics. Do not invent placeholder text or ellipses.",
    languageInstruction(languageCode),
    personaLine,
    `Athlete excuse: ${excuse.slice(0, 400)}`,
    `Set languageCode to ${languageCode}.`,
  ]
    .filter(Boolean)
    .join("\n");
}

const FALLBACK_COPY: Record<
  ExcusePattern,
  { reframe: string; spokenReply: string; quest: ExcuseMicroQuest }
> = {
  later: {
    reframe:
      "Tomorrow stack gets heavier when today stays at zero. Two minutes now still counts as showing up.",
    spokenReply: "Kal theek hai — par aaj ke do minute abhi bhi streak bachate hain. Chalo shuru karte hain.",
    quest: {
      exerciseId: "push-standard",
      exerciseName: "Push-Ups",
      targetReps: 6,
      label: "6 reps, rest 20s, repeat once — under two minutes.",
    },
  },
  fatigue: {
    reframe:
      "Fatigue is real — we are not chasing a full session, just one easy win to keep the chain alive.",
    spokenReply: "Thakaan samajh mein aati hai. Sirf ek chhota plank hold — bas streak lock karte hain.",
    quest: {
      exerciseId: "core-plank",
      exerciseName: "Plank",
      holdSeconds: 25,
      label: "25s hold, breathe slow, no heroics.",
    },
  },
  time: {
    reframe: "You do have five minutes — we will use two and bank the streak before life pulls you away.",
    spokenReply: "Do minute kaafi hain — quick squats, log it, done.",
    quest: {
      exerciseId: "legs-squat",
      exerciseName: "Air Squats",
      targetReps: 8,
      label: "8 reps, two sets, 20s rest — clock-friendly.",
    },
  },
  mood: {
    reframe: "Mood follows action more often than the reverse — one tiny set can flip the mental line.",
    spokenReply: "Mood low hai — koi baat nahi. Teen controlled push-ups, bas body ko wake-up call.",
    quest: {
      exerciseId: "push-standard",
      exerciseName: "Push-Ups",
      targetReps: 5,
      label: "5 reps at an easy tempo — treat it like a warm-up, not a test.",
    },
  },
  soreness: {
    reframe:
      "Soreness is a signal to go gentle, not silent — blood flow without loading heavy keeps the habit.",
    spokenReply: "Sore hai — easy dead hang, shoulders packed, twenty seconds only.",
    quest: {
      exerciseId: "pull-scapular",
      exerciseName: "Active Hang",
      holdSeconds: 20,
      label: "20s hang — decompress, no kipping.",
    },
  },
};

export function fallbackExcuseResponse(
  excuse: string,
  languageCode: LanguageCode,
  patternHint?: ExcusePattern,
): ExcuseDestroyerResponse {
  const pattern = inferExcusePattern(excuse, patternHint);
  const pack = FALLBACK_COPY[pattern];
  return {
    excuseHeard: excuse.trim().slice(0, 240) || EXCUSE_PRESET_CHIPS.find((c) => c.pattern === pattern)?.label || "Today is hard",
    pattern,
    reframe: pack.reframe,
    microQuest: pack.quest,
    spokenReply: pack.spokenReply,
    languageCode,
    source: "fallback",
  };
}

export function normalizeExcuseResponse(
  raw: Record<string, unknown> | null,
  excuse: string,
  languageCode: LanguageCode,
): ExcuseDestroyerResponse | null {
  if (!raw) return null;
  const pattern = EXCUSE_PATTERNS.includes(raw.pattern as ExcusePattern)
    ? (raw.pattern as ExcusePattern)
    : inferExcusePattern(excuse);
  const questRaw = raw.microQuest as Record<string, unknown> | undefined;
  const candidate: ExcuseDestroyerResponse = {
    excuseHeard: String(raw.excuseHeard ?? excuse).trim(),
    pattern,
    reframe: String(raw.reframe ?? "").trim(),
    spokenReply: String(raw.spokenReply ?? "").trim(),
    languageCode: String(raw.languageCode ?? languageCode),
    source: "sarvam",
    microQuest: {
      exerciseId: String(questRaw?.exerciseId ?? "").trim(),
      exerciseName: String(questRaw?.exerciseName ?? "").trim(),
      label: String(questRaw?.label ?? "").trim(),
      targetReps:
        typeof questRaw?.targetReps === "number" ? questRaw.targetReps : undefined,
      holdSeconds:
        typeof questRaw?.holdSeconds === "number" ? questRaw.holdSeconds : undefined,
    },
  };
  return isValidExcuseResponse(candidate) ? candidate : null;
}

export function activeSessionFromMicroQuest(
  quest: ExcuseMicroQuest,
  languageCode: LanguageCode,
): ActiveWorkoutSession {
  const hold = quest.holdSeconds != null && quest.holdSeconds > 0;
  return {
    title: "2-Min Streak Save",
    languageCode,
    logSource: "guided",
    exercises: [
      {
        id: quest.exerciseId,
        name: quest.exerciseName,
        targetSets: hold ? 1 : 2,
        targetReps: hold ? 0 : (quest.targetReps ?? 5),
        targetHoldSeconds: hold ? quest.holdSeconds! : null,
        restSec: hold ? 0 : 25,
        cue: quest.label,
      },
    ],
  };
}
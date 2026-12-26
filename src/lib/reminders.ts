import type { AthleteGoal } from "@/lib/retention";
import type { SkillNode, SkillTrack } from "@/lib/types";

export interface HabitIcsInput {
  timeHHMM: string;
  goalTitle: string;
  durationMin: number;
  now?: Date;
}

export interface RescueMicroAction {
  exerciseId: string;
  exerciseName: string;
  reps: number;
  holdSeconds: number | null;
  phrase: string;
}

export interface ComebackPromptInput {
  streak: number;
  setsToday: number;
  freezeCount: number;
  now?: Date;
  goal?: AthleteGoal | string | null;
  questNode?: SkillNode | null;
}

export interface ComebackPrompt {
  kind: "rescue" | "protected" | "start" | "freeze";
  title: string;
  message: string;
  actionLabel: string | null;
  rescueAction: RescueMicroAction | null;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

const RESCUE_POOL: RescueMicroAction[] = [
  {
    exerciseId: "push-standard",
    exerciseName: "Push-Ups",
    reps: 10,
    holdSeconds: null,
    phrase: "10 push-ups",
  },
  {
    exerciseId: "pull-scapular",
    exerciseName: "Scapular Pull-Ups",
    reps: 8,
    holdSeconds: null,
    phrase: "8 scapular pulls",
  },
  {
    exerciseId: "core-plank",
    exerciseName: "Hollow Plank",
    reps: 0,
    holdSeconds: 20,
    phrase: "20s hollow plank",
  },
  {
    exerciseId: "legs-squat",
    exerciseName: "Air Squats",
    reps: 12,
    holdSeconds: null,
    phrase: "12 air squats",
  },
  {
    exerciseId: "core-hollow",
    exerciseName: "Hollow Body Hold",
    reps: 0,
    holdSeconds: 15,
    phrase: "15s dead hang–style hollow hold",
  },
  {
    exerciseId: "pull-negatives",
    exerciseName: "Negative Pull-Ups",
    reps: 3,
    holdSeconds: null,
    phrase: "3 controlled negatives",
  },
];

export function goalToQuestTrack(goal: AthleteGoal | string | null | undefined): SkillTrack {
  switch (goal) {
    case "first_pullup":
      return "pull";
    case "muscle_up":
    case "handstand":
      return "skills";
    case "daily_consistency":
    default:
      return "pull";
  }
}

export function adaptiveQuestFromNode(node: SkillNode): RescueMicroAction {
  const hold = node.targetHoldSeconds ?? null;
  const reps = hold ? 0 : Math.max(1, node.targetReps ?? 5);
  const value = hold ?? reps;
  const unit = hold ? `${value}s` : `${value} reps`;
  return {
    exerciseId: node.id,
    exerciseName: node.name,
    reps: hold ? 0 : value,
    holdSeconds: hold,
    phrase: `${node.shortName ?? node.name} · ${unit}`,
  };
}

export function pickRescueMicroAction(input: {
  streak: number;
  now?: Date;
}): RescueMicroAction {
  const now = input.now ?? new Date();
  const hour = now.getHours();
  const bucket = hour < 11 ? 0 : hour < 17 ? 1 : hour < 22 ? 2 : 3;
  const index = Math.abs((bucket * 7 + now.getDate() + input.streak) % RESCUE_POOL.length);
  return RESCUE_POOL[index]!;
}

export function isValidHabitTime(timeHHMM: string): boolean {
  return TIME_PATTERN.test(timeHHMM);
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function icsStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function localDateStamp(date: Date): string {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldIcsLine(line: string): string {
  if (line.length <= 75) {
    return line;
  }
  const chunks = [line.slice(0, 75)];
  let remaining = line.slice(75);
  while (remaining.length > 0) {
    chunks.push(` ${remaining.slice(0, 74)}`);
    remaining = remaining.slice(74);
  }
  return chunks.join("\r\n");
}

export function generateHabitIcs(input: HabitIcsInput): string {
  const timeHHMM = isValidHabitTime(input.timeHHMM) ? input.timeHHMM : "18:00";
  const durationMin = Math.max(5, Math.min(180, Math.round(input.durationMin) || 30));
  const goalTitle = input.goalTitle.trim() || "calisthenics";
  const now = input.now ?? new Date();
  const [hours, minutes] = timeHHMM.split(":").map((part) => Number(part));
  const start = new Date(now);
  start.setHours(hours, minutes, 0, 0);
  if (start.getTime() <= now.getTime()) {
    start.setDate(start.getDate() + 1);
  }

  const uid = `repquest-habit-${localDateStamp(start)}-${timeHHMM.replace(":", "")}@repquest.app`;
  const description = escapeIcsText(
    `RepQuest daily ${goalTitle} session. Log one set to protect the streak.`,
  );
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RepQuest//Habit Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${icsStamp(now)}`,
    `DTSTART:${localDateStamp(start)}T${pad(hours)}${pad(minutes)}00`,
    `DURATION:PT${durationMin}M`,
    "RRULE:FREQ=DAILY",
    "SUMMARY:RepQuest Calisthenics Session",
    `DESCRIPTION:${description}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

function primaryRescueAction(input: ComebackPromptInput): RescueMicroAction {
  if (input.questNode) {
    return adaptiveQuestFromNode(input.questNode);
  }
  return pickRescueMicroAction({ streak: input.streak, now: input.now });
}

export function getComebackPrompt(input: ComebackPromptInput): ComebackPrompt {
  const streak = Math.max(0, Math.round(input.streak) || 0);
  const setsToday = Math.max(0, Math.round(input.setsToday) || 0);
  const freezeCount = Math.max(0, Math.round(input.freezeCount) || 0);
  const rescue = primaryRescueAction(input);

  if (setsToday > 0) {
    return {
      kind: "protected",
      title: "Streak protected",
      message:
        streak > 0
          ? `You already logged today. ${streak}-day streak is safe — stop on a clean set.`
          : "You already logged today. Come back tomorrow and keep the chain alive.",
      actionLabel: null,
      rescueAction: null,
    };
  }

  if (streak <= 0) {
    return {
      kind: "start",
      title: "Start a No-Zero Day",
      message: `No-Zero-Day Rescue: ${rescue.phrase} right now starts the streak without guilt.`,
      actionLabel: `Do ${rescue.phrase}`,
      rescueAction: rescue,
    };
  }

  if (freezeCount > 0) {
    return {
      kind: "freeze",
      title: "Freeze Shield is armed",
      message: `No-Zero-Day Rescue: ${rescue.phrase} right now protects your ${streak}-day streak. A Freeze Shield is ready if today slips.`,
      actionLabel: `Do ${rescue.phrase}`,
      rescueAction: rescue,
    };
  }

  return {
    kind: "rescue",
    title: "No-Zero-Day Rescue",
    message: `No-Zero-Day Rescue: ${rescue.phrase} right now protects your ${streak}-day streak.`,
    actionLabel: `Do ${rescue.phrase}`,
    rescueAction: rescue,
  };
}

export function downloadIcsFile(filename: string, contents: string): void {
  const blob = new Blob([contents], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export interface BeatLastSnapshot {
  label: string;
  kind: "first" | "beat-reps" | "beat-hold" | "matched";
  priorReps: number | null;
  priorHoldSeconds: number | null;
}

export function logMatchesQuestNode(
  log: { exerciseId?: string | null; exerciseName: string },
  node: SkillNode,
): boolean {
  const id = (log.exerciseId ?? "").toLowerCase();
  const name = log.exerciseName.toLowerCase();
  const nodeId = node.id.toLowerCase();
  if (id === nodeId || id.includes(nodeId)) return true;
  const nodeName = node.name.toLowerCase();
  if (name.includes(nodeName) || nodeName.includes(name)) return true;
  for (const alias of node.aliases ?? []) {
    if (name.includes(alias.toLowerCase())) return true;
  }
  return false;
}

export function beatLastLabelForExercise(
  logs: { exerciseId?: string | null; exerciseName: string; reps: number; holdSeconds?: number | null }[],
  exerciseId: string,
  exerciseName: string,
  isHold: boolean,
): BeatLastSnapshot {
  const keyName = exerciseName.toLowerCase();
  const matches = logs.filter((log) => {
    const id = log.exerciseId?.toLowerCase() ?? "";
    if (id && id === exerciseId.toLowerCase()) return true;
    return log.exerciseName.toLowerCase().includes(keyName) || keyName.includes(log.exerciseName.toLowerCase());
  });
  if (matches.length === 0) {
    return {
      label: "First set today",
      kind: "first",
      priorReps: null,
      priorHoldSeconds: null,
    };
  }
  if (isHold) {
    const best = Math.max(...matches.map((log) => log.holdSeconds ?? 0));
    return {
      label: `Beat last time: ${best}s`,
      kind: "beat-hold",
      priorReps: null,
      priorHoldSeconds: best,
    };
  }
  const best = Math.max(...matches.map((log) => log.reps ?? 0));
  return {
    label: `Beat last time: ${best} reps`,
    kind: "beat-reps",
    priorReps: best,
    priorHoldSeconds: null,
  };
}
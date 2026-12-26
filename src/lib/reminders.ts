export interface HabitIcsInput {
  timeHHMM: string;
  goalTitle: string;
  durationMin: number;
  now?: Date;
}

export interface ComebackPromptInput {
  streak: number;
  setsToday: number;
  freezeCount: number;
}

export interface ComebackPrompt {
  kind: "rescue" | "protected" | "start" | "freeze";
  title: string;
  message: string;
  actionLabel: string | null;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

export function getComebackPrompt(input: ComebackPromptInput): ComebackPrompt {
  const streak = Math.max(0, Math.round(input.streak) || 0);
  const setsToday = Math.max(0, Math.round(input.setsToday) || 0);
  const freezeCount = Math.max(0, Math.round(input.freezeCount) || 0);

  if (setsToday > 0) {
    return {
      kind: "protected",
      title: "Streak protected",
      message:
        streak > 0
          ? `You already logged today. ${streak}-day streak is safe — stop on a clean set.`
          : "You already logged today. Come back tomorrow and keep the chain alive.",
      actionLabel: null,
    };
  }

  if (streak <= 0) {
    return {
      kind: "start",
      title: "Start a No-Zero Day",
      message: "No-Zero-Day Rescue: 10 push-ups right now starts the streak without guilt.",
      actionLabel: "Do 10 push-ups",
    };
  }

  if (freezeCount > 0) {
    return {
      kind: "freeze",
      title: "Freeze Shield is armed",
      message: `No-Zero-Day Rescue: 10 push-ups right now protects your ${streak}-day streak. A Freeze Shield is ready if today slips.`,
      actionLabel: "Do 10 push-ups",
    };
  }

  return {
    kind: "rescue",
    title: "No-Zero-Day Rescue",
    message: `No-Zero-Day Rescue: 10 push-ups right now protects your ${streak}-day streak.`,
    actionLabel: "Do 10 push-ups",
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

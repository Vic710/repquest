import type { AthleteSnapshot } from "@/lib/athlete-state";

export interface WorkoutExportPayload {
  exportedAt: string;
  profile: AthleteSnapshot["profile"];
  journey: AthleteSnapshot["journey"];
  personalRecords: AthleteSnapshot["personalRecords"];
  heatmap: AthleteSnapshot["heatmap"];
  completedDays: number[];
  logs: AthleteSnapshot["recentLogs"];
  formChecks: AthleteSnapshot["formHistory"];
}

const CSV_COLUMNS = [
  "id",
  "loggedAt",
  "exerciseName",
  "exerciseId",
  "reps",
  "sets",
  "holdSeconds",
  "rpe",
  "xpEarned",
  "source",
  "isNewPr",
  "languageCode",
  "transcript",
  "coachCue",
] as const;

export function buildWorkoutExport(
  snapshot: AthleteSnapshot,
  exportedAt = new Date().toISOString(),
): WorkoutExportPayload {
  return {
    exportedAt,
    profile: snapshot.profile,
    journey: snapshot.journey,
    personalRecords: snapshot.personalRecords,
    heatmap: snapshot.heatmap,
    completedDays: snapshot.completedDays,
    logs: snapshot.recentLogs,
    formChecks: snapshot.formHistory,
  };
}

const CSV_FORMULA_PREFIX = /^[=+\-@\t\r]/;

export function csvEscape(value: unknown): string {
  let text = value == null ? "" : String(value);
  if (CSV_FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function workoutLogsToCsv(snapshot: AthleteSnapshot): string {
  const header = CSV_COLUMNS.join(",");
  const rows = snapshot.recentLogs.map((log) =>
    CSV_COLUMNS.map((column) => csvEscape(log[column])).join(","),
  );
  return [header, ...rows].join("\n");
}

export function workoutSnapshotToJson(snapshot: AthleteSnapshot): string {
  return `${JSON.stringify(buildWorkoutExport(snapshot), null, 2)}\n`;
}

export function downloadTextFile(filename: string, contents: string, mimeType: string): void {
  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

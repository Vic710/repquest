import type { ActiveWorkoutExercise, ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { GeneratedPlan, GeneratedPlanDay } from "@/lib/planGeneration";
import type { LanguageCode } from "@/lib/types";

export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export function weekdayIndex(day: string): number {
  const value = day.trim().toLowerCase();
  return WEEKDAYS.findIndex((name) => {
    const full = name.toLowerCase();
    return value === full || value === full.slice(0, 3) || new RegExp("^" + full + "\\b").test(value);
  });
}

export function currentWeekday(date: Date): number {
  const name = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Asia/Kolkata" }).format(date);
  return weekdayIndex(name);
}

export function plainText(text: string): string {
  return text.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim();
}

export interface SelectedReleaseSession {
  day: GeneratedPlanDay;
  index: number;
  isToday: boolean;
}

export function selectReleaseSession(plan: GeneratedPlan, date: Date): SelectedReleaseSession | null {
  if (!plan.days?.length) return null;
  const today = currentWeekday(date);
  for (let offset = 0; offset < 7; offset++) {
    const target = (today + offset) % 7;
    const index = plan.days.findIndex((day) => weekdayIndex(day.day) === target);
    if (index >= 0) return { day: plan.days[index], index, isToday: offset === 0 };
  }
  // Some generated plans label sessions "Day 1", "Day 2", and so on.
  const start = date.getTime() + 330 * 60 * 1000;
  const epochDay = Math.floor(start / 86_400_000);
  const index = ((epochDay % plan.days.length) + plan.days.length) % plan.days.length;
  return { day: plan.days[index], index, isToday: true };
}

export function releaseWorkout(plan: GeneratedPlan, day: GeneratedPlanDay, languageCode: LanguageCode): ActiveWorkoutSession {
  const level = plan.level;
  const defaultSets = day.minutes <= 15 || level === "beginner" ? 2 : 3;
  const exercises: ActiveWorkoutExercise[] = day.blocks.map((raw, index) => {
    const block = plainText(raw);
    const setsReps = block.match(/(\d+)\s*(?:sets?\s*(?:of|x|×)|x|×)\s*(\d+)\s*(seconds?|secs?|s)?\b/i);
    const duration = block.match(/(\d+)\s*(?:seconds?|secs?|s)\b/i);
    const hold = /\b(hold|holds|hang|hangs|hollow|plank|l-sit|wall sit|handstand|lever|crow pose)\b/i.test(block)
      && !/\b(plank to|plank jacks|to plank)\b/i.test(block);
    const timed = Boolean(duration) || Boolean(setsReps?.[3]) || hold;
    const sets = setsReps ? Math.min(6, Math.max(1, Number(setsReps[1]))) : defaultSets;
    const seconds = duration
      ? Number(duration[1])
      : level === "beginner" ? 20 : level === "intermediate" ? 30 : 40;
    const reps = setsReps && !timed
      ? Number(setsReps[2])
      : level === "beginner" ? 6 : level === "intermediate" ? 8 : 10;
    return {
      id: block.slice(0, 100) + "-" + (index + 1),
      name: block.slice(0, 120),
      targetSets: sets,
      targetReps: timed ? 0 : Math.min(50, Math.max(1, reps)),
      targetHoldSeconds: timed ? Math.min(120, Math.max(5, seconds)) : null,
      restSec: 60,
      cue: "Move with control and stop if anything causes pain.",
    };
  });
  return {
    title: plainText(day.day) + " · " + plainText(day.title),
    languageCode,
    exercises,
  };
}

export function prescriptionLabel(exercise: ActiveWorkoutExercise): string {
  return exercise.targetHoldSeconds
    ? exercise.targetSets + " × " + exercise.targetHoldSeconds + " sec"
    : exercise.targetSets + " × " + exercise.targetReps + " reps";
}

export function releaseSessionCompleted(
  session: ActiveWorkoutSession,
  logs: { exerciseName: string; sets: number }[],
): boolean {
  return session.exercises.length > 0 && session.exercises.every((exercise) =>
    logs.filter((log) => log.exerciseName === exercise.name).reduce((sum, log) => sum + log.sets, 0) >= exercise.targetSets,
  );
}

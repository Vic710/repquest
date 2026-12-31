import { shiftIstDateKey } from "@/lib/dateKey";

export const REST_DAYS_PER_WEEK = 2;
export const REST_DAY_WINDOW_DAYS = 7;

export type CheckInKind = "trained" | "rest";

export interface DailyCheckIn {
  date: string;
  kind: CheckInKind;
}

export function isCheckInKind(value: unknown): value is CheckInKind {
  return value === "trained" || value === "rest";
}

export function restDaysInWindow(
  checkIns: DailyCheckIn[],
  today: string,
  windowDays = REST_DAY_WINDOW_DAYS,
): number {
  const start = shiftIstDateKey(today, -(windowDays - 1));
  return checkIns.filter(
    (entry) => entry.kind === "rest" && entry.date >= start && entry.date <= today,
  ).length;
}

export function canLogRestDay(
  checkIns: DailyCheckIn[],
  today: string,
  cap = REST_DAYS_PER_WEEK,
): { allowed: boolean; used: number; remaining: number } {
  const todayEntry = checkIns.find((entry) => entry.date === today);
  const used = restDaysInWindow(
    checkIns.filter((entry) => entry.date !== today),
    today,
  );
  if (todayEntry?.kind === "rest") {
    return { allowed: true, used: used + 1, remaining: Math.max(0, cap - used - 1) };
  }
  const remaining = Math.max(0, cap - used);
  return { allowed: remaining > 0, used, remaining };
}

export function activityDaysFromLogsAndCheckIns(
  logDays: string[],
  checkIns: DailyCheckIn[],
): string[] {
  const days = new Set(logDays);
  for (const entry of checkIns) {
    days.add(entry.date);
  }
  return [...days].sort();
}

export function latestActivityDate(
  logDays: string[],
  checkIns: DailyCheckIn[],
): string | null {
  const days = activityDaysFromLogsAndCheckIns(logDays, checkIns);
  return days.length > 0 ? days[days.length - 1]! : null;
}

import { getIstDateKey, shiftIstDateKey } from "@/lib/dateKey";

export type WeekDayCell = {
  date: string;
  weekday: string;
  sets: number;
  xp: number;
  isToday: boolean;
  isFuture: boolean;
  active: boolean;
};

const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

function utcDayOfWeek(stamp: string): number {
  const [year, month, day] = stamp.split("-").map((part) => Number(part));
  const anchor = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return anchor.getUTCDay();
}

/** Monday-starting calendar week (IST) containing `todayStamp`. */
export function mondayOfWeekContaining(todayStamp: string): string {
  const dow = utcDayOfWeek(todayStamp);
  const daysFromMonday = dow === 0 ? 6 : dow - 1;
  return shiftIstDateKey(todayStamp, -daysFromMonday);
}

export function buildWeekConsistencyStrip(
  heatmap: { date: string; sets: number; xp: number }[],
  todayStamp = getIstDateKey(),
): { days: WeekDayCell[]; weekSets: number; weekXp: number } {
  const byDate = new Map(heatmap.map((row) => [row.date, row]));
  const monday = mondayOfWeekContaining(todayStamp);
  const days: WeekDayCell[] = [];
  let weekSets = 0;
  let weekXp = 0;

  for (let offset = 0; offset < 7; offset += 1) {
    const date = shiftIstDateKey(monday, offset);
    const row = byDate.get(date);
    const sets = row?.sets ?? 0;
    const xp = row?.xp ?? 0;
    weekSets += sets;
    weekXp += xp;
    const isFuture = date > todayStamp;
    days.push({
      date,
      weekday: WEEKDAY_SHORT[offset] ?? date.slice(5),
      sets,
      xp,
      isToday: date === todayStamp,
      isFuture,
      active: !isFuture && sets > 0,
    });
  }

  return { days, weekSets, weekXp };
}
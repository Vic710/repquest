import { pluralUnit } from "@/lib/plural";

/** Profile / analytics copy for active-day counts. */
export function formatActiveDaysLabel(activeDays: number): string {
  const n = Math.max(0, Math.floor(activeDays));
  return `${n} active ${pluralUnit(n, "day")}`;
}
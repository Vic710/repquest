const IST_TIME_ZONE = "Asia/Kolkata";

/** Calendar date `YYYY-MM-DD` in India Standard Time (Asia/Kolkata). */
export function getIstDateKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Shift an IST calendar date key by a number of days. */
export function shiftIstDateKey(stamp: string, days: number): string {
  const [year, month, day] = stamp.split("-").map((part) => Number(part));
  const anchor = new Date(Date.UTC(year, month - 1, day, 6, 30, 0));
  anchor.setUTCDate(anchor.getUTCDate() + days);
  return getIstDateKey(anchor);
}
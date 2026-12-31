import { getDb } from "@/lib/db";
import {
  canLogRestDay,
  isCheckInKind,
  restDaysInWindow,
  REST_DAYS_PER_WEEK,
  type CheckInKind,
  type DailyCheckIn,
} from "@/lib/checkIn";
import { todayDateKey } from "@/lib/dailyChallenge";

function nowIso(): string {
  return new Date().toISOString();
}

export function migrateDailyCheckIns(db = getDb()): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS daily_checkins (
      user_id TEXT NOT NULL,
      date_key TEXT NOT NULL,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, date_key)
    );
    CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date
      ON daily_checkins (user_id, date_key);
  `);
}

function mapRow(row: Record<string, unknown>): DailyCheckIn | null {
  const kind = String(row.kind);
  if (!isCheckInKind(kind)) return null;
  return { date: String(row.date_key), kind };
}

export function listCheckIns(userId: string, limit = 60): DailyCheckIn[] {
  migrateDailyCheckIns();
  const rows = getDb()
    .prepare(
      `SELECT date_key, kind FROM daily_checkins
       WHERE user_id = ?
       ORDER BY date_key DESC
       LIMIT ?`,
    )
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map(mapRow).filter((row): row is DailyCheckIn => row != null);
}

export function getCheckIn(userId: string, dateKey: string): DailyCheckIn | null {
  migrateDailyCheckIns();
  const row = getDb()
    .prepare(
      `SELECT date_key, kind FROM daily_checkins WHERE user_id = ? AND date_key = ?`,
    )
    .get(userId, dateKey) as Record<string, unknown> | undefined;
  return row ? mapRow(row) : null;
}

export function upsertCheckIn(
  userId: string,
  dateKey: string,
  kind: CheckInKind,
): DailyCheckIn {
  migrateDailyCheckIns();
  getDb()
    .prepare(
      `INSERT INTO daily_checkins (user_id, date_key, kind, created_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, date_key) DO UPDATE SET kind = excluded.kind`,
    )
    .run(userId, dateKey, kind, nowIso());
  return { date: dateKey, kind };
}

export function recordDailyCheckIn(
  userId: string,
  kind: CheckInKind,
  dateKey = todayDateKey(),
):
  | { ok: true; checkIn: DailyCheckIn; already: boolean; restDaysUsed: number; restDaysRemaining: number }
  | { ok: false; error: string; restDaysUsed: number; restDaysRemaining: number } {
  const existing = listCheckIns(userId, 90);
  const todayEntry = existing.find((entry) => entry.date === dateKey) ?? null;

  if (kind === "trained") {
    const checkIn = upsertCheckIn(userId, dateKey, "trained");
    const next = listCheckIns(userId, 90);
    const used = restDaysInWindow(next, dateKey);
    return {
      ok: true,
      checkIn,
      already: todayEntry?.kind === "trained",
      restDaysUsed: used,
      restDaysRemaining: Math.max(0, REST_DAYS_PER_WEEK - used),
    };
  }

  if (todayEntry?.kind === "trained") {
    const used = restDaysInWindow(existing, dateKey);
    return {
      ok: false,
      error: "Today is already logged as a training day.",
      restDaysUsed: used,
      restDaysRemaining: Math.max(0, REST_DAYS_PER_WEEK - used),
    };
  }

  const gate = canLogRestDay(existing, dateKey);
  if (!gate.allowed) {
    return {
      ok: false,
      error: `Rest days are capped at ${REST_DAYS_PER_WEEK} per week.`,
      restDaysUsed: gate.used,
      restDaysRemaining: 0,
    };
  }

  const checkIn = upsertCheckIn(userId, dateKey, "rest");
  const next = listCheckIns(userId, 90);
  const used = restDaysInWindow(next, dateKey);
  return {
    ok: true,
    checkIn,
    already: todayEntry?.kind === "rest",
    restDaysUsed: used,
    restDaysRemaining: Math.max(0, REST_DAYS_PER_WEEK - used),
  };
}

export function checkInSummary(userId: string, dateKey = todayDateKey()) {
  const checkIns = listCheckIns(userId, 90);
  const today = checkIns.find((entry) => entry.date === dateKey) ?? null;
  const used = restDaysInWindow(checkIns, dateKey);
  return {
    today,
    restDaysUsed: used,
    restDaysRemaining: Math.max(0, REST_DAYS_PER_WEEK - used),
    restDayCap: REST_DAYS_PER_WEEK,
    recent: checkIns.slice(0, 14),
  };
}

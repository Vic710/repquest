import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { RELEASE_SCHEMA_SQL } from "@/lib/releaseSchema";
import {
  DEFAULT_CURRENT_NODES,
  DEFAULT_MASTERED_NODES,
} from "@/data/calisthenics-kb";
import { SCHEMA_SQL } from "@/lib/dbSchema";
import { rankForXp } from "@/lib/retention";
import type { LanguageCode } from "@/lib/types";
import type {
  AthleteGoal,
  AthleteLevel,
  SetSource,
  SkillProgressStatus,
  UsageEventType,
} from "@/lib/retention";
import type { VerificationMethod } from "@/lib/videoVerify";
import {
  formatTopPrLabel,
  normalizeLeaderboardHandle,
  normalizeProofUrl,
  type LeaderboardEntry,
} from "@/lib/leaderboard";

export interface AthleteProfile {
  userId: string;
  displayName: string;
  goal: AthleteGoal;
  level: AthleteLevel;
  preferredLanguage: LanguageCode;
  dailyTargetSets: number;
  weeklyDaysTarget: number;
  xp: number;
  rank: string;
  currentStreak: number;
  longestStreak: number;
  streakFreezes: number;
  onboardingCompleted: boolean;
  completedPlanDays: number[];
  createdAt: string;
  updatedAt: string;
}

export interface SetLogRecord {
  id: string;
  userId: string;
  exerciseId: string;
  exerciseName: string;
  reps: number;
  sets: number;
  holdSeconds: number | null;
  rpe: number | null;
  xpEarned: number;
  source: SetSource;
  transcript: string;
  coachCue: string;
  languageCode: string;
  isNewPr: boolean;
  verified: boolean;
  formScore: number | null;
  verificationMethod: VerificationMethod | null;
  loggedAt: string;
}

export interface FormCheckRecord {
  id: string;
  userId: string;
  exerciseName: string;
  formScore: number;
  repsDetected: number;
  phase: string;
  telemetryJson: string;
  sarvamCritique: string;
  createdAt: string;
}

export interface SkillProgressRecord {
  userId: string;
  nodeId: string;
  status: SkillProgressStatus;
  bestReps: number;
  bestHoldSeconds: number;
  unlockedAt: string | null;
  masteredAt: string | null;
}

export interface UsageEventRecord {
  id: string;
  userId: string;
  eventType: UsageEventType;
  metadataJson: string;
  createdAt: string;
}

const globalStore = globalThis as unknown as {
  repquestDb?: Database.Database;
  repquestDbPath?: string;
};

export function resolveDataDir(): string {
  const preferred =
    process.env.REPQUEST_DATA_DIR?.trim() ||
    path.join(process.cwd(), ".repquest-data");
  if (canWrite(preferred)) {
    return preferred;
  }
  const fallback = path.join("/tmp", "repquest-data");
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

function canWrite(dir: string): boolean {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function openDatabase(): Database.Database {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  if (tursoUrl) {
    // libsql matches the better-sqlite3 sync API and can open a hosted Turso database.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Libsql = require("libsql") as new (
      url: string,
      options?: { authToken?: string },
    ) => Database.Database;
    return new Libsql(tursoUrl, {
      authToken: process.env.TURSO_AUTH_TOKEN?.trim() || undefined,
    });
  }
  const dbPath = path.join(resolveDataDir(), "repquest.db");
  return new Database(dbPath);
}

export function getDb(): Database.Database {
  const tursoUrl = process.env.TURSO_DATABASE_URL?.trim();
  const dbPath = tursoUrl || path.join(resolveDataDir(), "repquest.db");
  if (globalStore.repquestDb && globalStore.repquestDbPath === dbPath) {
    return globalStore.repquestDb;
  }
  globalStore.repquestDb?.close();
  const db = openDatabase();
  if (!tursoUrl) {
    db.pragma("journal_mode = WAL");
  }
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA_SQL);
  db.exec(RELEASE_SCHEMA_SQL);
  migrateProfileColumns(db);
  migrateUserProfileSchema(db);
  migrateUserProfileExtendedColumns(db);
  migrateDailyCheckInsTable(db);
  migrateSetLogVerification(db);
  migrateLeaderboardTable(db);
  globalStore.repquestDb = db;
  globalStore.repquestDbPath = dbPath;
  return db;
}

export function resetDbForTests(): void {
  globalStore.repquestDb?.close();
  globalStore.repquestDb = undefined;
  globalStore.repquestDbPath = undefined;
}

function migrateUserProfileSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_profile (
      user_id TEXT PRIMARY KEY,
      goal TEXT NOT NULL DEFAULT 'first-10-pullups',
      coach_persona TEXT NOT NULL DEFAULT 'encouraging',
      equipment TEXT NOT NULL DEFAULT 'none',
      language TEXT NOT NULL DEFAULT 'en-IN',
      onboarding_completed INTEGER NOT NULL DEFAULT 0,
      daily_challenge_completed_date TEXT,
      session_minutes INTEGER NOT NULL DEFAULT 30,
      primary_focus TEXT NOT NULL DEFAULT 'first_pullup',
      updated_at TEXT NOT NULL
    );
  `);
}

function migrateUserProfileExtendedColumns(db: Database.Database): void {
  const columns = db
    .prepare(`PRAGMA table_info(user_profile)`)
    .all() as { name: string }[];
  const names = new Set(columns.map((column) => column.name));
  if (!names.has("session_minutes")) {
    db.exec(
      `ALTER TABLE user_profile ADD COLUMN session_minutes INTEGER NOT NULL DEFAULT 30`,
    );
  }
  if (!names.has("primary_focus")) {
    db.exec(
      `ALTER TABLE user_profile ADD COLUMN primary_focus TEXT NOT NULL DEFAULT 'first_pullup'`,
    );
  }
  if (!names.has("adaptive_mode")) {
    db.exec(
      `ALTER TABLE user_profile ADD COLUMN adaptive_mode TEXT NOT NULL DEFAULT 'none'`,
    );
  }
  if (!names.has("height_cm")) {
    db.exec(`ALTER TABLE user_profile ADD COLUMN height_cm REAL`);
  }
  if (!names.has("weight_kg")) {
    db.exec(`ALTER TABLE user_profile ADD COLUMN weight_kg REAL`);
  }
}

function migrateDailyCheckInsTable(db: Database.Database): void {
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

function migrateLeaderboardTable(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS leaderboard_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL UNIQUE,
      handle TEXT NOT NULL UNIQUE,
      xp INTEGER NOT NULL,
      rank_title TEXT NOT NULL,
      streak_days INTEGER NOT NULL,
      verified_sets INTEGER NOT NULL,
      top_pr_label TEXT NOT NULL,
      proof_url TEXT,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_leaderboard_xp ON leaderboard_entries (xp DESC, updated_at ASC);
    CREATE INDEX IF NOT EXISTS idx_leaderboard_verified ON leaderboard_entries (verified_sets DESC);
  `);
}

function migrateSetLogVerification(db: Database.Database): void {
  const columns = db
    .prepare(`PRAGMA table_info(set_logs)`)
    .all() as { name: string }[];
  const names = new Set(columns.map((column) => column.name));
  if (!names.has("verified")) {
    db.exec(
      `ALTER TABLE set_logs ADD COLUMN verified INTEGER NOT NULL DEFAULT 0`,
    );
  }
  if (!names.has("form_score")) {
    db.exec(`ALTER TABLE set_logs ADD COLUMN form_score INTEGER`);
  }
  if (!names.has("verification_method")) {
    db.exec(`ALTER TABLE set_logs ADD COLUMN verification_method TEXT`);
  }
}

function migrateProfileColumns(db: Database.Database): void {
  const columns = db.prepare(`PRAGMA table_info(athlete_profiles)`).all() as { name: string }[];
  if (!columns.some((column) => column.name === "completed_plan_days")) {
    db.exec(
      `ALTER TABLE athlete_profiles ADD COLUMN completed_plan_days TEXT NOT NULL DEFAULT '[]'`,
    );
  }
  db.exec(`
    UPDATE athlete_profiles
    SET current_streak = 0, longest_streak = 0
    WHERE current_streak = 1
      AND longest_streak = 1
      AND user_id NOT IN (SELECT DISTINCT user_id FROM set_logs)
  `);
}

export function parseCompletedDays(raw: unknown): number[] {
  let values: unknown = raw;
  if (typeof raw === "string") {
    try {
      values = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(values)) {
    return [];
  }
  return [
    ...new Set(
      values.filter(
        (day): day is number => Number.isInteger(day) && day >= 1 && day <= 30,
      ),
    ),
  ].sort((a, b) => a - b);
}

export function saveCompletedPlanDays(userId: string, days: number[]): number[] {
  ensureProfile(userId);
  const completedPlanDays = parseCompletedDays(days);
  getDb()
    .prepare(
      `UPDATE athlete_profiles SET completed_plan_days = ?, updated_at = ? WHERE user_id = ?`,
    )
    .run(JSON.stringify(completedPlanDays), nowIso(), userId);
  return completedPlanDays;
}

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function ensureProfile(userId: string): AthleteProfile {
  const existing = getProfile(userId);
  if (existing) {
    return existing;
  }
  const createdAt = nowIso();
  const xp = 0;
  getDb()
    .prepare(
      `INSERT INTO athlete_profiles (
        user_id, display_name, goal, level, preferred_language, daily_target_sets,
        weekly_days_target, xp, rank, current_streak, longest_streak, streak_freezes,
        onboarding_completed, completed_plan_days, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      userId,
      "Athlete",
      "first_pullup",
      "beginner",
      "en-IN",
      3,
      4,
      xp,
      rankForXp(xp),
      0,
      0,
      0,
      0,
      "[]",
      createdAt,
      createdAt,
    );

  const insertSkill = getDb().prepare(
    `INSERT OR IGNORE INTO skill_progress (
      user_id, node_id, status, best_reps, best_hold_seconds, unlocked_at, mastered_at
    ) VALUES (?, ?, ?, 0, 0, ?, ?)`,
  );
  for (const nodeId of DEFAULT_MASTERED_NODES) {
    insertSkill.run(userId, nodeId, "mastered", createdAt, createdAt);
  }
  for (const nodeId of Object.values(DEFAULT_CURRENT_NODES)) {
    insertSkill.run(userId, nodeId, "unlocked", createdAt, null);
  }
  return getProfile(userId)!;
}

export function getProfile(userId: string): AthleteProfile | null {
  const row = getDb()
    .prepare(`SELECT * FROM athlete_profiles WHERE user_id = ?`)
    .get(userId) as Record<string, unknown> | undefined;
  return row ? mapProfile(row) : null;
}

export function updateProfile(
  userId: string,
  patch: Partial<
    Pick<
      AthleteProfile,
      | "displayName"
      | "goal"
      | "level"
      | "preferredLanguage"
      | "dailyTargetSets"
      | "weeklyDaysTarget"
      | "xp"
      | "rank"
      | "currentStreak"
      | "longestStreak"
      | "streakFreezes"
      | "onboardingCompleted"
    >
  >,
): AthleteProfile {
  const current = ensureProfile(userId);
  const next = { ...current, ...patch, updatedAt: nowIso() };
  getDb()
    .prepare(
      `UPDATE athlete_profiles SET
        display_name = ?, goal = ?, level = ?, preferred_language = ?,
        daily_target_sets = ?, weekly_days_target = ?, xp = ?, rank = ?,
        current_streak = ?, longest_streak = ?, streak_freezes = ?,
        onboarding_completed = ?, updated_at = ?
      WHERE user_id = ?`,
    )
    .run(
      next.displayName,
      next.goal,
      next.level,
      next.preferredLanguage,
      next.dailyTargetSets,
      next.weeklyDaysTarget,
      next.xp,
      next.rank,
      next.currentStreak,
      next.longestStreak,
      next.streakFreezes,
      next.onboardingCompleted ? 1 : 0,
      next.updatedAt,
      userId,
    );
  return getProfile(userId)!;
}

export function insertSetLog(
  input: Omit<
    SetLogRecord,
    "id" | "loggedAt" | "verified" | "formScore" | "verificationMethod"
  > &
    Partial<Pick<SetLogRecord, "verified" | "formScore" | "verificationMethod">> & {
      loggedAt?: string;
    },
): SetLogRecord {
  const record: SetLogRecord = {
    ...input,
    verified: input.verified ?? false,
    formScore: input.formScore ?? null,
    verificationMethod: input.verificationMethod ?? null,
    id: newId(),
    loggedAt: input.loggedAt ?? nowIso(),
  };
  getDb()
    .prepare(
      `INSERT INTO set_logs (
        id, user_id, exercise_id, exercise_name, reps, sets, hold_seconds, rpe,
        xp_earned, source, transcript, coach_cue, language_code, is_new_pr,
        verified, form_score, verification_method, logged_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      record.id,
      record.userId,
      record.exerciseId,
      record.exerciseName,
      record.reps,
      record.sets,
      record.holdSeconds,
      record.rpe,
      record.xpEarned,
      record.source,
      record.transcript,
      record.coachCue,
      record.languageCode,
      record.isNewPr ? 1 : 0,
      record.verified ? 1 : 0,
      record.formScore,
      record.verificationMethod,
      record.loggedAt,
    );
  return record;
}

export function getSetLog(userId: string, id: string): SetLogRecord | null {
  const row = getDb()
    .prepare(`SELECT * FROM set_logs WHERE user_id = ? AND id = ?`)
    .get(userId, id) as Record<string, unknown> | undefined;
  return row ? mapSetLog(row) : null;
}

export function deleteSetLog(userId: string, id: string): SetLogRecord | null {
  const existing = getSetLog(userId, id);
  if (!existing) {
    return null;
  }
  getDb().prepare(`DELETE FROM set_logs WHERE user_id = ? AND id = ?`).run(userId, id);
  return existing;
}

export function updateSetLog(
  userId: string,
  id: string,
  patch: Pick<SetLogRecord, "reps" | "sets" | "holdSeconds" | "rpe" | "xpEarned">,
): SetLogRecord | null {
  const existing = getSetLog(userId, id);
  if (!existing) {
    return null;
  }
  getDb()
    .prepare(
      `UPDATE set_logs SET reps = ?, sets = ?, hold_seconds = ?, rpe = ?, xp_earned = ?
       WHERE user_id = ? AND id = ?`,
    )
    .run(
      patch.reps,
      patch.sets,
      patch.holdSeconds,
      patch.rpe,
      patch.xpEarned,
      userId,
      id,
    );
  return getSetLog(userId, id);
}

export function setLogPrFlag(userId: string, id: string, isNewPr: boolean): void {
  getDb()
    .prepare(`UPDATE set_logs SET is_new_pr = ? WHERE user_id = ? AND id = ?`)
    .run(isNewPr ? 1 : 0, userId, id);
}

export function listAllSetLogs(userId: string): SetLogRecord[] {
  const rows = getDb()
    .prepare(`SELECT * FROM set_logs WHERE user_id = ? ORDER BY logged_at ASC`)
    .all(userId) as Record<string, unknown>[];
  return rows.map(mapSetLog);
}

export function listSetLogs(userId: string, limit = 80): SetLogRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM set_logs WHERE user_id = ? ORDER BY logged_at DESC LIMIT ?`,
    )
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map(mapSetLog);
}

export function listExerciseLogs(
  userId: string,
  exerciseName: string,
): SetLogRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM set_logs WHERE user_id = ? AND exercise_name = ? ORDER BY logged_at DESC`,
    )
    .all(userId, exerciseName) as Record<string, unknown>[];
  return rows.map(mapSetLog);
}

export function insertFormCheck(
  input: Omit<FormCheckRecord, "id" | "createdAt"> & { createdAt?: string },
): FormCheckRecord {
  const record: FormCheckRecord = {
    ...input,
    id: newId(),
    createdAt: input.createdAt ?? nowIso(),
  };
  getDb()
    .prepare(
      `INSERT INTO form_checks (
        id, user_id, exercise_name, form_score, reps_detected, phase,
        telemetry_json, sarvam_critique, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      record.id,
      record.userId,
      record.exerciseName,
      record.formScore,
      record.repsDetected,
      record.phase,
      record.telemetryJson,
      record.sarvamCritique,
      record.createdAt,
    );
  return record;
}

export function listFormChecks(userId: string, limit = 40): FormCheckRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM form_checks WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`,
    )
    .all(userId, limit) as Record<string, unknown>[];
  return rows.map(mapFormCheck);
}

export function upsertSkillProgress(
  userId: string,
  nodeId: string,
  status: SkillProgressStatus,
  best?: { reps?: number; holdSeconds?: number },
): SkillProgressRecord {
  ensureProfile(userId);
  const existing = getDb()
    .prepare(`SELECT * FROM skill_progress WHERE user_id = ? AND node_id = ?`)
    .get(userId, nodeId) as Record<string, unknown> | undefined;
  const stamp = nowIso();
  const bestReps = Math.max(Number(existing?.best_reps ?? 0), best?.reps ?? 0);
  const bestHold = Math.max(
    Number(existing?.best_hold_seconds ?? 0),
    best?.holdSeconds ?? 0,
  );
  const unlockedAt =
    status === "locked"
      ? null
      : ((existing?.unlocked_at as string | null) ?? stamp);
  const masteredAt =
    status === "mastered"
      ? ((existing?.mastered_at as string | null) ?? stamp)
      : null;
  getDb()
    .prepare(
      `INSERT INTO skill_progress (
        user_id, node_id, status, best_reps, best_hold_seconds, unlocked_at, mastered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id, node_id) DO UPDATE SET
        status = excluded.status,
        best_reps = excluded.best_reps,
        best_hold_seconds = excluded.best_hold_seconds,
        unlocked_at = excluded.unlocked_at,
        mastered_at = excluded.mastered_at`,
    )
    .run(userId, nodeId, status, bestReps, bestHold, unlockedAt, masteredAt);
  return listSkillProgress(userId).find((entry) => entry.nodeId === nodeId)!;
}

export function listSkillProgress(userId: string): SkillProgressRecord[] {
  const rows = getDb()
    .prepare(`SELECT * FROM skill_progress WHERE user_id = ?`)
    .all(userId) as Record<string, unknown>[];
  return rows.map(mapSkill);
}

export function insertUsageEvent(
  userId: string,
  eventType: UsageEventType,
  metadata: Record<string, unknown> = {},
): UsageEventRecord {
  const record: UsageEventRecord = {
    id: newId(),
    userId,
    eventType,
    metadataJson: JSON.stringify(metadata),
    createdAt: nowIso(),
  };
  getDb()
    .prepare(
      `INSERT INTO usage_events (id, user_id, event_type, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      record.id,
      record.userId,
      record.eventType,
      record.metadataJson,
      record.createdAt,
    );
  return record;
}

export function countVerifiedSetsForUser(userId: string): number {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(sets), 0) as total FROM set_logs WHERE user_id = ? AND verified = 1`,
    )
    .get(userId) as { total: number };
  return Number(row.total ?? 0);
}

export function latestPrLabelForUser(userId: string): string {
  const row = getDb()
    .prepare(
      `SELECT exercise_name, reps, hold_seconds FROM set_logs
       WHERE user_id = ? AND is_new_pr = 1
       ORDER BY logged_at DESC LIMIT 1`,
    )
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return "No PR logged yet";
  return formatTopPrLabel({
    exerciseName: String(row.exercise_name),
    reps: Number(row.reps),
    holdSeconds: row.hold_seconds == null ? null : Number(row.hold_seconds),
  });
}

export function buildLeaderboardStats(userId: string): Pick<
  LeaderboardEntry,
  "xp" | "rankTitle" | "streakDays" | "verifiedSets" | "topPrLabel"
> {
  const profile = ensureProfile(userId);
  return {
    xp: profile.xp,
    rankTitle: profile.rank,
    streakDays: profile.currentStreak,
    verifiedSets: countVerifiedSetsForUser(userId),
    topPrLabel: latestPrLabelForUser(userId),
  };
}

export function listLeaderboardEntries(options?: {
  verifiedOnly?: boolean;
}): LeaderboardEntry[] {
  const verifiedOnly = options?.verifiedOnly === true;
  const rows = verifiedOnly
    ? (getDb()
        .prepare(
          `SELECT * FROM leaderboard_entries
           WHERE proof_url IS NOT NULL AND TRIM(proof_url) != ''
           ORDER BY xp DESC, updated_at ASC`,
        )
        .all() as Record<string, unknown>[])
    : (getDb()
        .prepare(
          `SELECT * FROM leaderboard_entries ORDER BY xp DESC, updated_at ASC`,
        )
        .all() as Record<string, unknown>[]);
  return rows.map(mapLeaderboardEntry);
}

export function upsertLeaderboardEntry(input: {
  userId: string;
  handle: string;
  proofUrl?: string | null;
}): LeaderboardEntry | { error: "invalid_handle" | "invalid_proof" | "handle_taken" } {
  const handle = normalizeLeaderboardHandle(input.handle);
  if (!handle) return { error: "invalid_handle" };
  const proofUrl =
    input.proofUrl === undefined ? null : normalizeProofUrl(input.proofUrl);
  if (input.proofUrl != null && input.proofUrl !== "" && proofUrl === null) {
    return { error: "invalid_proof" };
  }

  const db = getDb();
  const handleOwner = db
    .prepare(`SELECT user_id FROM leaderboard_entries WHERE handle = ? COLLATE NOCASE`)
    .get(handle) as { user_id: string } | undefined;
  if (handleOwner && handleOwner.user_id !== input.userId) {
    return { error: "handle_taken" };
  }

  const stats = buildLeaderboardStats(input.userId);
  const existing = db
    .prepare(`SELECT id FROM leaderboard_entries WHERE user_id = ?`)
    .get(input.userId) as { id: string } | undefined;
  const updatedAt = nowIso();
  const proofToSave =
    proofUrl !== null
      ? proofUrl
      : existing
        ? ((
            db
              .prepare(`SELECT proof_url FROM leaderboard_entries WHERE user_id = ?`)
              .get(input.userId) as { proof_url: string | null }
          ).proof_url ?? null)
        : null;

  if (existing) {
    db.prepare(
      `UPDATE leaderboard_entries SET
        handle = ?, xp = ?, rank_title = ?, streak_days = ?, verified_sets = ?,
        top_pr_label = ?, proof_url = ?, updated_at = ?
       WHERE user_id = ?`,
    ).run(
      handle,
      stats.xp,
      stats.rankTitle,
      stats.streakDays,
      stats.verifiedSets,
      stats.topPrLabel,
      proofToSave,
      updatedAt,
      input.userId,
    );
    return getLeaderboardEntryByUserId(input.userId)!;
  }

  const id = newId();
  db.prepare(
    `INSERT INTO leaderboard_entries (
      id, user_id, handle, xp, rank_title, streak_days, verified_sets,
      top_pr_label, proof_url, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    input.userId,
    handle,
    stats.xp,
    stats.rankTitle,
    stats.streakDays,
    stats.verifiedSets,
    stats.topPrLabel,
    proofToSave,
    updatedAt,
  );
  return getLeaderboardEntryByUserId(input.userId)!;
}

export function getLeaderboardEntryByUserId(userId: string): LeaderboardEntry | null {
  const row = getDb()
    .prepare(`SELECT * FROM leaderboard_entries WHERE user_id = ?`)
    .get(userId) as Record<string, unknown> | undefined;
  return row ? mapLeaderboardEntry(row) : null;
}

function mapLeaderboardEntry(row: Record<string, unknown>): LeaderboardEntry {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    handle: String(row.handle),
    xp: Number(row.xp),
    rankTitle: String(row.rank_title),
    streakDays: Number(row.streak_days),
    verifiedSets: Number(row.verified_sets),
    topPrLabel: String(row.top_pr_label),
    proofUrl: row.proof_url == null || String(row.proof_url).trim() === ""
      ? null
      : String(row.proof_url),
    updatedAt: String(row.updated_at),
  };
}

export function listUsageEvents(userId: string): UsageEventRecord[] {
  const rows = getDb()
    .prepare(
      `SELECT * FROM usage_events WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(userId) as Record<string, unknown>[];
  return rows.map(mapEvent);
}

export function countUsageEventsByType(userId: string, eventType: UsageEventType): number {
  const row = getDb()
    .prepare(
      `SELECT COUNT(*) AS count FROM usage_events WHERE user_id = ? AND event_type = ?`,
    )
    .get(userId, eventType) as { count: number };
  return Number(row.count);
}

function mapProfile(row: Record<string, unknown>): AthleteProfile {
  return {
    userId: String(row.user_id),
    displayName: String(row.display_name),
    goal: row.goal as AthleteGoal,
    level: row.level as AthleteLevel,
    preferredLanguage: row.preferred_language as LanguageCode,
    dailyTargetSets: Number(row.daily_target_sets),
    weeklyDaysTarget: Number(row.weekly_days_target),
    xp: Number(row.xp),
    rank: String(row.rank),
    currentStreak: Number(row.current_streak),
    longestStreak: Number(row.longest_streak),
    streakFreezes: Number(row.streak_freezes),
    onboardingCompleted: Number(row.onboarding_completed) === 1,
    completedPlanDays: parseCompletedDays(row.completed_plan_days ?? "[]"),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapSetLog(row: Record<string, unknown>): SetLogRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    exerciseId: String(row.exercise_id),
    exerciseName: String(row.exercise_name),
    reps: Number(row.reps),
    sets: Number(row.sets),
    holdSeconds: row.hold_seconds == null ? null : Number(row.hold_seconds),
    rpe: row.rpe == null ? null : Number(row.rpe),
    xpEarned: Number(row.xp_earned),
    source: row.source as SetSource,
    transcript: String(row.transcript),
    coachCue: String(row.coach_cue),
    languageCode: String(row.language_code),
    isNewPr: Number(row.is_new_pr) === 1,
    verified: Number(row.verified ?? 0) === 1,
    formScore: row.form_score == null ? null : Number(row.form_score),
    verificationMethod:
      row.verification_method == null
        ? null
        : (String(row.verification_method) as VerificationMethod),
    loggedAt: String(row.logged_at),
  };
}

function mapFormCheck(row: Record<string, unknown>): FormCheckRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    exerciseName: String(row.exercise_name),
    formScore: Number(row.form_score),
    repsDetected: Number(row.reps_detected),
    phase: String(row.phase),
    telemetryJson: String(row.telemetry_json),
    sarvamCritique: String(row.sarvam_critique),
    createdAt: String(row.created_at),
  };
}

function mapSkill(row: Record<string, unknown>): SkillProgressRecord {
  return {
    userId: String(row.user_id),
    nodeId: String(row.node_id),
    status: row.status as SkillProgressStatus,
    bestReps: Number(row.best_reps),
    bestHoldSeconds: Number(row.best_hold_seconds),
    unlockedAt: row.unlocked_at == null ? null : String(row.unlocked_at),
    masteredAt: row.mastered_at == null ? null : String(row.mastered_at),
  };
}

function mapEvent(row: Record<string, unknown>): UsageEventRecord {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    eventType: row.event_type as UsageEventType,
    metadataJson: String(row.metadata_json),
    createdAt: String(row.created_at),
  };
}

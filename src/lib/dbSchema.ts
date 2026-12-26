export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS athlete_profiles (
  user_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  goal TEXT NOT NULL,
  level TEXT NOT NULL,
  preferred_language TEXT NOT NULL,
  daily_target_sets INTEGER NOT NULL,
  weekly_days_target INTEGER NOT NULL,
  xp INTEGER NOT NULL,
  rank TEXT NOT NULL,
  current_streak INTEGER NOT NULL,
  longest_streak INTEGER NOT NULL,
  streak_freezes INTEGER NOT NULL,
  onboarding_completed INTEGER NOT NULL,
  completed_plan_days TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS set_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  reps INTEGER NOT NULL,
  sets INTEGER NOT NULL,
  hold_seconds INTEGER,
  rpe INTEGER,
  xp_earned INTEGER NOT NULL,
  source TEXT NOT NULL,
  transcript TEXT NOT NULL,
  coach_cue TEXT NOT NULL,
  language_code TEXT NOT NULL,
  is_new_pr INTEGER NOT NULL DEFAULT 0,
  logged_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS form_checks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  form_score INTEGER NOT NULL,
  reps_detected INTEGER NOT NULL,
  phase TEXT NOT NULL,
  telemetry_json TEXT NOT NULL,
  sarvam_critique TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS skill_progress (
  user_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  status TEXT NOT NULL,
  best_reps INTEGER NOT NULL,
  best_hold_seconds INTEGER NOT NULL,
  unlocked_at TEXT,
  mastered_at TEXT,
  PRIMARY KEY (user_id, node_id)
);

CREATE TABLE IF NOT EXISTS usage_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  metadata_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_set_logs_user_time ON set_logs (user_id, logged_at);
CREATE INDEX IF NOT EXISTS idx_form_checks_user_time ON form_checks (user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_usage_events_user_time ON usage_events (user_id, created_at);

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
`;

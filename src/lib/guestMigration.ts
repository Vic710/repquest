import { getDb } from "@/lib/db";

const USER_TABLES = [
  "athlete_profiles",
  "set_logs",
  "form_checks",
  "skill_progress",
  "usage_events",
  "leaderboard_entries",
  "user_profile",
  "daily_checkins",
  "onboarding_answers",
  "generated_plans",
  "subscriptions",
] as const;

function tableExists(name: string): boolean {
  const row = getDb()
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?`)
    .get(name) as { name: string } | undefined;
  return Boolean(row);
}

/**
 * Move guest training data onto a newly signed-in account.
 * If the account already has a profile, guest rows stay on the guest id.
 */
export function migrateGuestDataToUser(guestId: string, userId: string): { moved: boolean } {
  if (!guestId.startsWith("guest:") || !userId.startsWith("user:")) {
    return { moved: false };
  }
  const db = getDb();
  const existing = db
    .prepare(`SELECT user_id FROM athlete_profiles WHERE user_id = ?`)
    .get(userId) as { user_id: string } | undefined;
  if (existing) return { moved: false };

  const guestProfile = db
    .prepare(`SELECT user_id FROM athlete_profiles WHERE user_id = ?`)
    .get(guestId) as { user_id: string } | undefined;
  if (!guestProfile) return { moved: false };

  const migrate = db.transaction(() => {
    for (const table of USER_TABLES) {
      if (!tableExists(table)) continue;
      db.prepare(`UPDATE ${table} SET user_id = ? WHERE user_id = ?`).run(userId, guestId);
    }
  });
  migrate();
  return { moved: true };
}

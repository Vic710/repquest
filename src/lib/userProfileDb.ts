import {
  DAILY_CHALLENGE_XP,
  dailyChallengeForDate,
  todayDateKey,
} from "@/lib/dailyChallenge";
import {
  RECOVERY_EXERCISE_ID,
  RECOVERY_SESSION_XP,
  SORE_GROUP_LABELS,
  isSoreMuscleGroup,
  type SoreMuscleGroup,
} from "@/lib/recovery";
import { getDb, ensureProfile, insertSetLog, listSetLogs, updateProfile } from "@/lib/db";
import {
  DEFAULT_USER_PROFILE,
  mapResolutionGoalToAthleteGoal,
  parseUserLanguage,
  isCoachPersona,
  isEquipmentOption,
  isAdaptiveProfileMode,
  isResolutionGoal,
  type UserProfile,
} from "@/lib/userProfile";
import { type AthleteGoal, nextStreak, rankForXp, dayStamp } from "@/lib/retention";
import { latestActivityDate } from "@/lib/checkIn";
import { listCheckIns } from "@/lib/checkInDb";
import { clampHeightCm, clampWeightKg } from "@/lib/skillGrades";
import { isAthleteLevel } from "@/lib/workoutPlans";
import {
  isOnboardingPrimaryFocus,
  ONBOARDING_SESSION_MINUTES,
} from "@/lib/onboardingFlow";

function nowIso(): string {
  return new Date().toISOString();
}

function mapRow(row: Record<string, unknown>): UserProfile {
  return {
    userId: String(row.user_id),
    goal: String(row.goal) as UserProfile["goal"],
    coachPersona: String(row.coach_persona) as UserProfile["coachPersona"],
    equipment: String(row.equipment) as UserProfile["equipment"],
    language: row.language as UserProfile["language"],
    onboardingCompleted: Number(row.onboarding_completed) === 1,
    dailyChallengeCompletedDate:
      row.daily_challenge_completed_date == null
        ? null
        : String(row.daily_challenge_completed_date),
    sessionMinutes:
      typeof row.session_minutes === "number"
        ? row.session_minutes
        : Number(row.session_minutes) || 30,
    primaryFocus: String(row.primary_focus ?? "first_pullup"),
    adaptiveMode: isAdaptiveProfileMode(row.adaptive_mode)
      ? row.adaptive_mode
      : "none",
    heightCm: clampHeightCm(row.height_cm),
    weightKg: clampWeightKg(row.weight_kg),
    updatedAt: String(row.updated_at),
  };
}

function lastActivityDate(userId: string): string | null {
  const lastLog = listSetLogs(userId, 1)[0];
  return latestActivityDate(
    lastLog ? [dayStamp(lastLog.loggedAt)] : [],
    listCheckIns(userId, 90),
  );
}

function parseSessionMinutes(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (ONBOARDING_SESSION_MINUTES.includes(n as (typeof ONBOARDING_SESSION_MINUTES)[number])) {
    return n;
  }
  return fallback;
}

function parseWeeklyDaysTarget(value: unknown, fallback: number): number {
  const n = typeof value === "number" ? Math.round(value) : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(7, Math.max(2, n));
}

export function ensureUserProfile(userId: string): UserProfile {
  const existing = getUserProfile(userId);
  if (existing) return existing;
  const athlete = ensureProfile(userId);
  const stamp = nowIso();
  getDb()
    .prepare(
      `INSERT INTO user_profile (
        user_id, goal, coach_persona, equipment, language,
        onboarding_completed, daily_challenge_completed_date,
        session_minutes, primary_focus, adaptive_mode, height_cm, weight_kg, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      userId,
      DEFAULT_USER_PROFILE.goal,
      DEFAULT_USER_PROFILE.coachPersona,
      DEFAULT_USER_PROFILE.equipment,
      athlete.preferredLanguage,
      athlete.onboardingCompleted ? 1 : 0,
      null,
      DEFAULT_USER_PROFILE.sessionMinutes,
      DEFAULT_USER_PROFILE.primaryFocus,
      DEFAULT_USER_PROFILE.adaptiveMode,
      DEFAULT_USER_PROFILE.heightCm,
      DEFAULT_USER_PROFILE.weightKg,
      stamp,
    );
  return getUserProfile(userId)!;
}

export function getUserProfile(userId: string): UserProfile | null {
  const row = getDb()
    .prepare(`SELECT * FROM user_profile WHERE user_id = ?`)
    .get(userId) as Record<string, unknown> | undefined;
  return row ? mapRow(row) : null;
}

export function saveUserProfile(
  userId: string,
  patch: Partial<
    Pick<
      UserProfile,
      | "goal"
      | "coachPersona"
      | "equipment"
      | "language"
      | "onboardingCompleted"
      | "dailyChallengeCompletedDate"
      | "sessionMinutes"
      | "primaryFocus"
      | "adaptiveMode"
      | "heightCm"
      | "weightKg"
    >
  >,
): UserProfile {
  const current = ensureUserProfile(userId);
  const next: UserProfile = {
    ...current,
    ...patch,
    updatedAt: nowIso(),
  };
  getDb()
    .prepare(
      `UPDATE user_profile SET
        goal = ?, coach_persona = ?, equipment = ?, language = ?,
        onboarding_completed = ?, daily_challenge_completed_date = ?,
        session_minutes = ?, primary_focus = ?, adaptive_mode = ?,
        height_cm = ?, weight_kg = ?, updated_at = ?
      WHERE user_id = ?`,
    )
    .run(
      next.goal,
      next.coachPersona,
      next.equipment,
      next.language,
      next.onboardingCompleted ? 1 : 0,
      next.dailyChallengeCompletedDate,
      next.sessionMinutes,
      next.primaryFocus,
      next.adaptiveMode,
      next.heightCm,
      next.weightKg,
      next.updatedAt,
      userId,
    );

  updateProfile(userId, {
    preferredLanguage: next.language,
    goal: mapResolutionGoalToAthleteGoal(next.goal),
    onboardingCompleted: next.onboardingCompleted,
  });

  return getUserProfile(userId)!;
}

export function completeDailyChallenge(
  userId: string,
  dateKey = todayDateKey(),
): { alreadyCompleted: boolean } {
  const profile = ensureUserProfile(userId);
  if (profile.dailyChallengeCompletedDate === dateKey) {
    return { alreadyCompleted: true };
  }

  const challenge = dailyChallengeForDate(dateKey);
  const athlete = ensureProfile(userId);
  const streak = nextStreak({
    currentStreak: athlete.currentStreak,
    longestStreak: athlete.longestStreak,
    streakFreezes: athlete.streakFreezes,
    lastWorkoutDate: lastActivityDate(userId),
    today: dateKey,
  });
  const xp = athlete.xp + DAILY_CHALLENGE_XP;

  insertSetLog({
    userId,
    exerciseId: challenge.exerciseId,
    exerciseName: challenge.exerciseName,
    reps: challenge.reps,
    sets: 1,
    holdSeconds: challenge.holdSeconds,
    rpe: null,
    xpEarned: DAILY_CHALLENGE_XP,
    source: "manual",
    transcript: challenge.transcript,
    coachCue: "Daily micro-challenge crushed — keep that momentum!",
    languageCode: profile.language,
    isNewPr: false,
  });

  updateProfile(userId, {
    xp,
    rank: rankForXp(xp),
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    streakFreezes: streak.streakFreezes,
  });

  saveUserProfile(userId, { dailyChallengeCompletedDate: dateKey });

  return { alreadyCompleted: false };
}

export function completeRecoverySession(
  userId: string,
  soreGroup: SoreMuscleGroup,
  dateKey = todayDateKey(),
): { alreadyCompleted: boolean } {
  const already = listSetLogs(userId, 80).some(
    (log) =>
      log.exerciseId === RECOVERY_EXERCISE_ID && dayStamp(log.loggedAt) === dateKey,
  );
  if (already) {
    return { alreadyCompleted: true };
  }

  const profile = ensureUserProfile(userId);
  const athlete = ensureProfile(userId);
  const streak = nextStreak({
    currentStreak: athlete.currentStreak,
    longestStreak: athlete.longestStreak,
    streakFreezes: athlete.streakFreezes,
    lastWorkoutDate: lastActivityDate(userId),
    today: dateKey,
  });
  const xp = athlete.xp + RECOVERY_SESSION_XP;

  insertSetLog({
    userId,
    exerciseId: RECOVERY_EXERCISE_ID,
    exerciseName: `Recovery · ${SORE_GROUP_LABELS[soreGroup]}`,
    reps: 1,
    sets: 1,
    holdSeconds: null,
    rpe: null,
    xpEarned: RECOVERY_SESSION_XP,
    source: "guided",
    transcript: `5-min recovery flow for ${soreGroup}`,
    coachCue: "Streak saved — mobility counts on low-energy days.",
    languageCode: profile.language,
    isNewPr: false,
  });

  updateProfile(userId, {
    xp,
    rank: rankForXp(xp),
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    streakFreezes: streak.streakFreezes,
  });

  return { alreadyCompleted: false };
}

export function mergeUserProfilePatch(
  userId: string,
  body: Record<string, unknown>,
): UserProfile {
  const current = ensureUserProfile(userId);
  const athlete = ensureProfile(userId);
  const nextGoal = isResolutionGoal(body.goal) ? body.goal : current.goal;

  const saved = saveUserProfile(userId, {
    goal: nextGoal,
    coachPersona: isCoachPersona(body.coachPersona) ? body.coachPersona : current.coachPersona,
    equipment: isEquipmentOption(body.equipment) ? body.equipment : current.equipment,
    language: parseUserLanguage(body.language ?? body.language_code, current.language),
    onboardingCompleted:
      body.onboardingCompleted === true
        ? true
        : body.onboardingCompleted === false
          ? false
          : current.onboardingCompleted,
    dailyChallengeCompletedDate:
      typeof body.dailyChallengeCompletedDate === "string"
        ? body.dailyChallengeCompletedDate
        : current.dailyChallengeCompletedDate,
    sessionMinutes: parseSessionMinutes(body.sessionMinutes, current.sessionMinutes),
    primaryFocus: isOnboardingPrimaryFocus(body.primaryFocus)
      ? body.primaryFocus
      : typeof body.primaryFocus === "string" && body.primaryFocus.trim()
        ? body.primaryFocus.trim()
        : current.primaryFocus,
    adaptiveMode: isAdaptiveProfileMode(body.adaptiveMode)
      ? body.adaptiveMode
      : current.adaptiveMode,
    heightCm:
      body.heightCm === null
        ? null
        : body.heightCm !== undefined
          ? clampHeightCm(body.heightCm) ?? current.heightCm
          : current.heightCm,
    weightKg:
      body.weightKg === null
        ? null
        : body.weightKg !== undefined
          ? clampWeightKg(body.weightKg) ?? current.weightKg
          : current.weightKg,
  });

  const athleteGoals: AthleteGoal[] = [
    "first_pullup",
    "muscle_up",
    "handstand",
    "daily_consistency",
  ];
  const athleteGoal =
    typeof body.athleteGoal === "string" && athleteGoals.includes(body.athleteGoal as AthleteGoal)
      ? (body.athleteGoal as AthleteGoal)
      : mapResolutionGoalToAthleteGoal(nextGoal);

  updateProfile(userId, {
    preferredLanguage: saved.language,
    goal: athleteGoal,
    onboardingCompleted: saved.onboardingCompleted,
    level:
      typeof body.level === "string" && isAthleteLevel(body.level) ? body.level : athlete.level,
    weeklyDaysTarget: parseWeeklyDaysTarget(body.weeklyDaysTarget, athlete.weeklyDaysTarget),
    dailyTargetSets:
      typeof body.dailyTargetSets === "number" && body.dailyTargetSets >= 1
        ? Math.min(12, Math.round(body.dailyTargetSets))
        : athlete.dailyTargetSets,
  });

  return getUserProfile(userId)!;
}
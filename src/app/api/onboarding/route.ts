import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { ensureProfile, insertUsageEvent, updateProfile } from "@/lib/db";
import { isLanguageCode } from "@/lib/languages";
import { GOALS, LEVELS, type AthleteGoal, type AthleteLevel } from "@/lib/retention";
import type { LanguageCode } from "@/lib/types";

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "onboarding");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) {
    return body;
  }
  const current = ensureProfile(userId);
  const goal = GOALS.includes(body.goal as AthleteGoal)
    ? (body.goal as AthleteGoal)
    : current.goal;
  const level = LEVELS.includes(body.level as AthleteLevel)
    ? (body.level as AthleteLevel)
    : current.level;
  const preferredLanguage = isLanguageCode(String(body.preferredLanguage ?? ""))
    ? (body.preferredLanguage as LanguageCode)
    : current.preferredLanguage;
  const dailyTargetSets = clampInt(body.dailyTargetSets, 1, 12, current.dailyTargetSets);
  const weeklyDaysTarget = clampInt(body.weeklyDaysTarget, 1, 7, current.weeklyDaysTarget);
  const streakFreezes =
    body.streakFreezes == null
      ? current.streakFreezes
      : clampInt(body.streakFreezes, 0, 5, current.streakFreezes);
  const complete = body.onboardingCompleted !== false;

  updateProfile(userId, {
    displayName:
      typeof body.displayName === "string" && body.displayName.trim()
        ? body.displayName.trim().slice(0, 40)
        : current.displayName,
    goal,
    level,
    preferredLanguage,
    dailyTargetSets,
    weeklyDaysTarget,
    streakFreezes,
    onboardingCompleted: complete ? true : current.onboardingCompleted,
  });

  if (complete && !current.onboardingCompleted) {
    insertUsageEvent(userId, "onboarding_completed", { goal, level });
  }

  return Response.json(buildAthleteSnapshot(userId), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

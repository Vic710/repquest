import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite, jsonResponse } from "@/lib/apiWriteGuard";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { apiJson, requireAthleteId } from "@/lib/caller";
import { dailyChallengeForDate, todayDateKey } from "@/lib/dailyChallenge";
import { isSoreMuscleGroup } from "@/lib/recovery";
import {
  completeDailyChallenge,
  completeRecoverySession,
  ensureUserProfile,
  mergeUserProfilePatch,
} from "@/lib/userProfileDb";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) return userId;

  const profile = ensureUserProfile(userId);
  const today = todayDateKey();
  return apiJson(
    request,
    {
      profile,
      dailyChallenge: dailyChallengeForDate(today),
      today,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "profile");
  if (userId instanceof Response) return userId;

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) return body;

  if (body.action === "completeRecovery") {
    if (!isSoreMuscleGroup(body.soreGroup)) {
      return jsonResponse(request, { error: "soreGroup is invalid" }, { status: 400 });
    }
    const dateKey =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : todayDateKey();
    const result = completeRecoverySession(userId, body.soreGroup, dateKey);
    const snapshot = buildAthleteSnapshot(userId);
    return jsonResponse(
      request,
      {
        profile: snapshot.userProfile,
        state: snapshot,
        alreadyCompleted: result.alreadyCompleted,
        xpAwarded: result.alreadyCompleted ? 0 : 20,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  if (body.action === "completeDailyChallenge") {
    const dateKey =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : todayDateKey();
    const result = completeDailyChallenge(userId, dateKey);
    const snapshot = buildAthleteSnapshot(userId);
    return jsonResponse(
      request,
      {
        profile: snapshot.userProfile,
        state: snapshot,
        alreadyCompleted: result.alreadyCompleted,
        xpAwarded: result.alreadyCompleted ? 0 : 25,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const saved = mergeUserProfilePatch(userId, body);
  const snapshot = buildAthleteSnapshot(userId);
  return jsonResponse(
    request,
    { profile: saved, state: snapshot },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
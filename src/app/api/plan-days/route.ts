import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { requireAthleteId } from "@/lib/caller";
import {
  ensureProfile,
  insertUsageEvent,
  parseCompletedDays,
  saveCompletedPlanDays,
} from "@/lib/db";

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const body = (await request.json()) as Record<string, unknown>;
  const dayNumber = Number(body.dayNumber ?? body.day);
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 30) {
    return Response.json({ error: "dayNumber must be an integer from 1 to 30" }, { status: 400 });
  }

  const profile = ensureProfile(userId);
  const completedDays = saveCompletedPlanDays(userId, [
    ...profile.completedPlanDays,
    dayNumber,
  ]);
  insertUsageEvent(userId, "quest_completed", { dayNumber, completedDays });

  return Response.json(
    { completedDays: parseCompletedDays(completedDays), state: buildAthleteSnapshot(userId) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

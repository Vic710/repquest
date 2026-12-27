import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import {
  ensureProfile,
  insertUsageEvent,
  parseCompletedDays,
  saveCompletedPlanDays,
} from "@/lib/db";

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "plan-days");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) {
    return body;
  }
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

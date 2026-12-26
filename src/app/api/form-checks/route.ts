import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { requireAthleteId } from "@/lib/caller";
import { insertFormCheck, insertUsageEvent } from "@/lib/db";

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const body = (await request.json()) as Record<string, unknown>;
  const exerciseName = String(body.exerciseName ?? "").trim();
  if (!exerciseName) {
    return Response.json({ error: "exerciseName is required" }, { status: 400 });
  }

  const record = insertFormCheck({
    userId,
    exerciseName,
    formScore: Math.max(0, Math.min(100, Math.round(Number(body.formScore ?? 0)))),
    repsDetected: Math.max(0, Math.round(Number(body.repsDetected ?? 0))),
    phase: String(body.phase ?? "TOP"),
    telemetryJson:
      typeof body.telemetryJson === "string"
        ? body.telemetryJson
        : JSON.stringify(body.telemetry ?? body.telemetryJson ?? {}),
    sarvamCritique: String(body.sarvamCritique ?? ""),
  });
  insertUsageEvent(userId, "form_checked", {
    exerciseName,
    formScore: record.formScore,
  });

  return Response.json(
    { formCheck: record, state: buildAthleteSnapshot(userId) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

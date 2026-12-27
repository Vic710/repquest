import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import {
  boundTelemetryJson,
  capLogString,
  LOG_EXERCISE_NAME_MAX,
} from "@/lib/logInputValidation";
import { insertFormCheck, insertUsageEvent } from "@/lib/db";

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "form-checks");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 16_384);
  if (body instanceof Response) {
    return body;
  }

  const exerciseName = capLogString(body.exerciseName, LOG_EXERCISE_NAME_MAX);
  if (!exerciseName) {
    return Response.json({ error: "exerciseName is required" }, { status: 400 });
  }

  const telemetryRaw =
    typeof body.telemetryJson === "string"
      ? body.telemetryJson
      : JSON.stringify(body.telemetry ?? body.telemetryJson ?? {});

  const record = insertFormCheck({
    userId,
    exerciseName,
    formScore: Math.max(0, Math.min(100, Math.round(Number(body.formScore ?? 0)))),
    repsDetected: Math.max(0, Math.min(500, Math.round(Number(body.repsDetected ?? 0)))),
    phase: capLogString(body.phase, 40) || "TOP",
    telemetryJson: boundTelemetryJson(telemetryRaw),
    sarvamCritique: capLogString(body.sarvamCritique, 500),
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
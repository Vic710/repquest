import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import {
  clampLogHoldSeconds,
  clampLogReps,
  clampLogRpe,
  clampLogSets,
} from "@/lib/logInputValidation";
import { parseSetLogId } from "@/lib/logId";
import { getSetLog, updateSetLog } from "@/lib/db";
import { recomputeAthleteFromLogs } from "@/lib/recompute";
import { computeXpEarned } from "@/lib/retention";
import { verifiedXpTotal } from "@/lib/videoVerify";
import { apiErrorResponse } from "@/lib/security";

export async function patchSetLogForRequest(
  request: Request,
  rawId: string,
): Promise<Response> {
  const userId = await guardAthleteWrite(request, "logs");
  if (userId instanceof Response) {
    return userId;
  }

  const id = parseSetLogId(rawId);
  if (!id) {
    return apiErrorResponse("Invalid set log id.", 400);
  }

  const body = await readJsonObjectBody(request, 4_096);
  if (body instanceof Response) {
    return body;
  }

  const existing = getSetLog(userId, id);
  if (!existing) {
    return apiErrorResponse("Set log not found.", 404);
  }

  const reps = body.reps !== undefined ? clampLogReps(body.reps) : existing.reps;
  const sets = body.sets !== undefined ? clampLogSets(body.sets) : existing.sets;
  const holdSeconds =
    body.holdSeconds !== undefined
      ? clampLogHoldSeconds(body.holdSeconds)
      : existing.holdSeconds;
  const rpe = body.rpe !== undefined ? clampLogRpe(body.rpe) : existing.rpe;

  const baseXp = computeXpEarned({
    reps,
    sets,
    holdSeconds,
    matchedNodeId: existing.exerciseId,
  });
  const xpEarned = existing.verified ? verifiedXpTotal(baseXp) : baseXp;

  try {
    const updated = updateSetLog(userId, id, {
      reps,
      sets,
      holdSeconds,
      rpe,
      xpEarned,
    });
    if (!updated) {
      return apiErrorResponse("Set log not found.", 404);
    }

    return Response.json(
      { log: updated, state: recomputeAthleteFromLogs(userId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return apiErrorResponse("Could not update set log.", 500);
  }
}
import { requireMutatingCaller, verifiedRateLimitCallerId } from "@/lib/caller";
import { deleteSetLog } from "@/lib/db";
import { parseSetLogId } from "@/lib/logId";
import { recomputeAthleteFromLogs } from "@/lib/recompute";
import { enforceRateLimit } from "@/lib/rate-limit";
import { apiErrorResponse } from "@/lib/security";

export async function deleteSetLogForRequest(
  request: Request,
  rawId: string,
): Promise<Response> {
  const userId = await requireMutatingCaller(request);
  if (userId instanceof Response) {
    return userId;
  }

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) {
    return rateId;
  }

  const limited = enforceRateLimit("logs-delete", rateId, "standard");
  if (limited) {
    return limited;
  }

  const id = parseSetLogId(rawId);
  if (!id) {
    return apiErrorResponse("Invalid set log id.", 400);
  }

  try {
    const deleted = deleteSetLog(userId, id);
    if (!deleted) {
      return apiErrorResponse("Set log not found.", 404);
    }

    return Response.json(
      { deletedId: id, state: recomputeAthleteFromLogs(userId) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return apiErrorResponse("Could not delete set log.", 500);
  }
}
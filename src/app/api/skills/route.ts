import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { requireAthleteId } from "@/lib/caller";
import { upsertSkillProgress } from "@/lib/db";
import type { SkillProgressStatus } from "@/lib/retention";

const STATUSES: SkillProgressStatus[] = ["locked", "unlocked", "mastered"];

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const body = (await request.json()) as Record<string, unknown>;
  const nodeId = String(body.nodeId ?? "").trim();
  const status = body.status as SkillProgressStatus;
  if (!nodeId || !STATUSES.includes(status)) {
    return Response.json(
      { error: "nodeId and status are required" },
      { status: 400 },
    );
  }

  const progress = upsertSkillProgress(userId, nodeId, status, {
    reps: Number(body.bestReps ?? 0),
    holdSeconds: Number(body.bestHoldSeconds ?? 0),
  });

  return Response.json(
    { progress, state: buildAthleteSnapshot(userId) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

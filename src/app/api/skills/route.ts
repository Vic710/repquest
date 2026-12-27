import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { isKnownSkillNodeId } from "@/lib/skillNodeIds";
import { upsertSkillProgress } from "@/lib/db";
import type { SkillProgressStatus } from "@/lib/retention";

const STATUSES: SkillProgressStatus[] = ["locked", "unlocked", "mastered"];

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "skills");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) {
    return body;
  }

  const nodeId = String(body.nodeId ?? "").trim();
  const status = body.status as SkillProgressStatus;
  if (!nodeId || !STATUSES.includes(status)) {
    return Response.json(
      { error: "nodeId and status are required" },
      { status: 400 },
    );
  }
  if (!isKnownSkillNodeId(nodeId)) {
    return Response.json({ error: "nodeId is not a known skill" }, { status: 400 });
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

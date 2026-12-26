import { requireAthleteId } from "@/lib/caller";
import { insertUsageEvent } from "@/lib/db";
import { EVENT_TYPES, type UsageEventType } from "@/lib/retention";

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const body = (await request.json()) as Record<string, unknown>;
  const eventType = body.eventType as UsageEventType;
  if (!EVENT_TYPES.includes(eventType)) {
    return Response.json({ error: "eventType is required" }, { status: 400 });
  }

  const metadata =
    body.metadata && typeof body.metadata === "object"
      ? (body.metadata as Record<string, unknown>)
      : {};
  const event = insertUsageEvent(userId, eventType, metadata);
  return Response.json(
    { event },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

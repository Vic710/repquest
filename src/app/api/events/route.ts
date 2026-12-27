import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import { insertUsageEvent } from "@/lib/db";
import { EVENT_TYPES, type UsageEventType } from "@/lib/retention";

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "events");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) {
    return body;
  }

  const eventType = body.eventType as UsageEventType;
  if (!EVENT_TYPES.includes(eventType)) {
    return Response.json({ error: "eventType is required" }, { status: 400 });
  }

  const metadata =
    body.metadata && typeof body.metadata === "object" && !Array.isArray(body.metadata)
      ? (body.metadata as Record<string, unknown>)
      : {};
  const event = insertUsageEvent(userId, eventType, metadata);
  return Response.json(
    { event },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
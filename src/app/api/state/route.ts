import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { requireAthleteId } from "@/lib/caller";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }
  return Response.json(buildAthleteSnapshot(userId), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

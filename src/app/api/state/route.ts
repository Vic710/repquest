import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { apiJson, requireAthleteId } from "@/lib/caller";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await requireAthleteId(request, { allowGuestMint: true });
  if (userId instanceof Response) {
    return userId;
  }
  return apiJson(request, buildAthleteSnapshot(userId), {
    headers: { "Cache-Control": "private, no-store" },
  });
}

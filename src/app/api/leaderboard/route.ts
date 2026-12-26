import { requireAthleteId } from "@/lib/caller";
import { listLeaderboardEntries, upsertLeaderboardEntry } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const verifiedOnly = url.searchParams.get("verifiedOnly") === "1";
  const entries = listLeaderboardEntries({ verifiedOnly });
  return Response.json(
    { entries },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const handle = typeof body.handle === "string" ? body.handle : "";
  const proofProvided = Object.prototype.hasOwnProperty.call(body, "proofUrl");
  const proofUrl = proofProvided
    ? typeof body.proofUrl === "string"
      ? body.proofUrl
      : body.proofUrl === null
        ? null
        : undefined
    : undefined;

  const result = upsertLeaderboardEntry({
    userId,
    handle,
    proofUrl: proofProvided ? proofUrl : undefined,
  });

  if ("error" in result) {
    if (result.error === "invalid_handle") {
      return Response.json(
        { error: "Handle must be 2–24 characters (letters, numbers, . _ -)." },
        { status: 400 },
      );
    }
    if (result.error === "invalid_proof") {
      return Response.json(
        { error: "Proof link must be a valid https:// URL." },
        { status: 400 },
      );
    }
    if (result.error === "handle_taken") {
      return Response.json({ error: "That handle is already taken." }, { status: 409 });
    }
  }

  return Response.json({
    entry: result,
    entries: listLeaderboardEntries({ verifiedOnly: false }),
  });
}
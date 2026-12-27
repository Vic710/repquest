import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite } from "@/lib/apiWriteGuard";
import { requireAthleteId } from "@/lib/caller";
import { listLeaderboardEntries, upsertLeaderboardEntry } from "@/lib/db";
import { mapPublicLeaderboardEntries } from "@/lib/leaderboard";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const url = new URL(request.url);
  const verifiedOnly = url.searchParams.get("verifiedOnly") === "1";
  const entries = mapPublicLeaderboardEntries(
    listLeaderboardEntries({ verifiedOnly }),
    userId,
  );
  return Response.json(
    { entries },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "leaderboard");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) {
    return body;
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

  const entries = mapPublicLeaderboardEntries(
    listLeaderboardEntries({ verifiedOnly: false }),
    userId,
  );

  if ("error" in result) {
    return Response.json({ error: "Unable to save leaderboard entry" }, { status: 500 });
  }

  return Response.json({
    entry: mapPublicLeaderboardEntries([result], userId)[0],
    entries,
  });
}
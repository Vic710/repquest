import { guardSarvamRoute, sarvamJsonResponse } from "@/lib/sarvamGuard";
import { identifyLanguage } from "@/lib/sarvamLab";
import { readLimitedBytes } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const blocked = await guardSarvamRoute(request, "sarvam-lid", 8_192);
  if (blocked) return blocked;

  const raw = await readLimitedBytes(request, 8_192);
  if (raw instanceof Response) return raw;

  let body: { input?: string };
  try {
    body = JSON.parse(new TextDecoder().decode(raw)) as { input?: string };
  } catch {
    return Response.json({ error: "JSON body is required" }, { status: 400 });
  }

  const input = body.input?.trim() ?? "";
  if (!input) {
    return Response.json({ error: "input is required" }, { status: 400 });
  }
  if (input.length > 1000) {
    return Response.json({ error: "Keep LID input under 1000 characters." }, { status: 400 });
  }

  return sarvamJsonResponse(request, await identifyLanguage(input));
}

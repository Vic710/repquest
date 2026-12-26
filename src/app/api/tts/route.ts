import { requireSignedInCaller, verifiedRateLimitCallerId } from "@/lib/caller";
import { isLanguageCode } from "@/lib/languages";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { jsonError, synthesizeSpeech } from "@/lib/sarvam";

export async function POST(request: Request) {
  const started = Date.now();
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return unauthorized;

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) return rateId;

  const limited = enforceRateLimit("tts", rateId);
  if (limited) return limited;

  try {
    const raw = await readLimitedBytes(request, 4_096);
    if (raw instanceof Response) return raw;
    const body = JSON.parse(new TextDecoder().decode(raw)) as {
      text?: string;
      language_code?: string;
    };
    const text = body.text?.trim() ?? "";
    if (!text) {
      return Response.json({ error: "text is required" }, { status: 400 });
    }
    if (text.length > 400) {
      return Response.json(
        { error: "Spoken cues must stay under 400 characters." },
        { status: 400 },
      );
    }

    const languageCode = isLanguageCode(body.language_code ?? "")
      ? body.language_code
      : "en-IN";

    const result = await synthesizeSpeech({
      text,
      languageCode: languageCode ?? "en-IN",
    });

    return Response.json({
      audioBase64: result.audioBase64,
      mimeType: "audio/wav",
      modelUsed: result.modelUsed,
      latencyMs: Date.now() - started,
    });
  } catch (error) {
    return jsonError(error);
  }
}

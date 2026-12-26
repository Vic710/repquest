import { requireSignedInCaller, verifiedRateLimitCallerId } from "@/lib/caller";
import { isLanguageCode } from "@/lib/languages";
import { LIMITS, validateAudioUpload } from "@/lib/inputValidation";
import { enforceRateLimit, rejectOversizedBody } from "@/lib/rate-limit";
import { jsonError, transcribeAudio } from "@/lib/sarvam";

export async function POST(request: Request) {
  const started = Date.now();
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return unauthorized;

  const oversized = rejectOversizedBody(request, LIMITS.sttAudioBytes);
  if (oversized) return oversized;

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) return rateId;

  const limited = enforceRateLimit("stt", rateId);
  if (limited) return limited;

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof Blob)) {
      return Response.json({ error: "Audio file is required" }, { status: 400 });
    }
    const invalidAudio = validateAudioUpload(file, LIMITS.sttAudioBytes);
    if (invalidAudio) return invalidAudio;

    const requestedLanguage = String(form.get("language_code") ?? "unknown");
    const languageCode =
      requestedLanguage === "unknown" || isLanguageCode(requestedLanguage)
        ? requestedLanguage === "en-IN"
          ? "unknown"
          : requestedLanguage
        : "unknown";

    const filename =
      file instanceof File && file.name
        ? file.name
        : file.type.includes("wav")
          ? "speech.wav"
          : "speech.webm";

    const result = await transcribeAudio({
      file,
      filename,
      languageCode,
    });

    return Response.json({
      transcript: result.transcript,
      language_code: result.language_code,
      latencyMs: Date.now() - started,
    });
  } catch (error) {
    return jsonError(error);
  }
}

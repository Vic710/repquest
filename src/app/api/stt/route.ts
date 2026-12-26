import { isLanguageCode } from "@/lib/languages";
import { jsonError, transcribeAudio } from "@/lib/sarvam";

export async function POST(request: Request) {
  const started = Date.now();

  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || file.size === 0) {
      return Response.json({ error: "Audio file is required" }, { status: 400 });
    }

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

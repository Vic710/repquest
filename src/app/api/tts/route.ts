import {
  attachGuestSessionIfNeeded,
  requireSignedInCaller,
  verifiedRateLimitCallerId,
} from "@/lib/caller";
import { isLanguageCode } from "@/lib/languages";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { speakClonedVoice } from "@/lib/sarvamLab";
import { isSarvamConfigured, jsonError, synthesizeSpeech } from "@/lib/sarvam";
import { isValidCoachVoice, resolveSpeakerForLanguage } from "@/lib/ttsVoices";

export async function POST(request: Request) {
  const started = Date.now();
  const done = (response: Response) =>
    attachGuestSessionIfNeeded(request, response);
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return done(unauthorized);

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) return done(rateId);

  const limited = enforceRateLimit("tts", rateId);
  if (limited) return done(limited);

  try {
    const raw = await readLimitedBytes(request, 4_096);
    if (raw instanceof Response) return done(raw);
    const body = JSON.parse(new TextDecoder().decode(raw)) as {
      text?: string;
      language_code?: string;
      clonedVoiceId?: string;
      speaker?: string;
    };
    const text = body.text?.trim() ?? "";
    if (!text) {
      return done(Response.json({ error: "text is required" }, { status: 400 }));
    }
    if (text.length > 400) {
      return done(
        Response.json(
          { error: "Spoken cues must stay under 400 characters." },
          { status: 400 },
        ),
      );
    }

    const languageCode = isLanguageCode(body.language_code ?? "")
      ? body.language_code
      : "en-IN";

    const clonedVoiceId = body.clonedVoiceId?.trim() ?? "";
    if (clonedVoiceId && isSarvamConfigured()) {
      try {
        const cloned = await speakClonedVoice({
          voiceId: clonedVoiceId,
          text,
          languageCode: languageCode ?? "en-IN",
        });
        if (cloned.audio_b64) {
          return done(
            Response.json({
              audioBase64: cloned.audio_b64,
              mimeType: "audio/mpeg",
              modelUsed: "sarvam-voice-clone",
              voiceMode: "cloned",
              latencyMs: Date.now() - started,
            }),
          );
        }
      } catch {
        // fall through to Bulbul
      }
    }

    const speakerHint = body.speaker?.trim();
    const speaker = isValidCoachVoice(speakerHint)
      ? speakerHint
      : resolveSpeakerForLanguage(languageCode ?? "en-IN", speakerHint);

    const result = await synthesizeSpeech({
      text,
      languageCode: languageCode ?? "en-IN",
      speaker,
    });

    return done(
      Response.json({
        audioBase64: result.audioBase64,
        mimeType: result.mimeType,
        modelUsed: result.modelUsed,
        voiceMode: "bulbul",
        latencyMs: Date.now() - started,
      }),
    );
  } catch (error) {
    return done(jsonError(error));
  }
}

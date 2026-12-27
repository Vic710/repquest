import {
  attachGuestSessionIfNeeded,
  requireSignedInCaller,
  verifiedRateLimitCallerId,
} from "@/lib/caller";
import { isLanguageCode } from "@/lib/languages";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { jsonError, translateText } from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

export async function POST(request: Request) {
  const started = Date.now();
  const done = (response: Response) =>
    attachGuestSessionIfNeeded(request, response);
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return done(unauthorized);

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) return done(rateId);

  const limited = enforceRateLimit("translate", rateId);
  if (limited) return done(limited);

  try {
    const raw = await readLimitedBytes(request, 8_192);
    if (raw instanceof Response) return done(raw);
    const body = JSON.parse(new TextDecoder().decode(raw)) as {
      input?: string;
      source_language_code?: string;
      target_language_code?: string;
    };
    const input = body.input?.trim() ?? "";
    if (!input) {
      return done(Response.json({ error: "input is required" }, { status: 400 }));
    }
    if (input.length > 1000) {
      return done(
        Response.json(
          { error: "Keep translation input under 1000 characters." },
          { status: 400 },
        ),
      );
    }

    const target = isLanguageCode(body.target_language_code ?? "")
      ? (body.target_language_code as LanguageCode)
      : "hi-IN";
    if (target === "en-IN") {
      return done(
        Response.json({
          translatedText: input,
          sourceLanguage: "en-IN",
          targetLanguage: target,
          modelUsed: "passthrough",
          latencyMs: Date.now() - started,
        }),
      );
    }

    const result = await translateText({
      input,
      sourceLanguage: body.source_language_code ?? "en-IN",
      targetLanguage: target,
    });

    return done(
      Response.json({
        translatedText: result.translatedText,
        sourceLanguage: result.sourceLanguage,
        targetLanguage: target,
        modelUsed: result.modelUsed,
        latencyMs: Date.now() - started,
      }),
    );
  } catch (error) {
    return done(jsonError(error));
  }
}

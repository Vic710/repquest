import { isLanguageCode } from "@/lib/languages";
import { readLimitedBytes } from "@/lib/rate-limit";
import { guardSarvamRoute } from "@/lib/sarvamGuard";
import { transliterateText } from "@/lib/sarvamLab";

export async function POST(request: Request) {
  const blocked = await guardSarvamRoute(request, "sarvam-transliterate", 8_192);
  if (blocked) return blocked;

  const raw = await readLimitedBytes(request, 8_192);
  if (raw instanceof Response) return raw;

  let body: {
    input?: string;
    source_language_code?: string;
    target_language_code?: string;
  };
  try {
    body = JSON.parse(new TextDecoder().decode(raw)) as typeof body;
  } catch {
    return Response.json({ error: "JSON body is required" }, { status: 400 });
  }

  const input = body.input?.trim() ?? "";
  if (!input) {
    return Response.json({ error: "input is required" }, { status: 400 });
  }
  if (input.length > 1000) {
    return Response.json(
      { error: "Keep transliteration input under 1000 characters." },
      { status: 400 },
    );
  }

  const source = isLanguageCode(body.source_language_code ?? "")
    ? (body.source_language_code as string)
    : "en-IN";
  const target = isLanguageCode(body.target_language_code ?? "")
    ? (body.target_language_code as string)
    : "hi-IN";

  return Response.json(
    await transliterateText({
      text: input,
      sourceLanguage: source,
      targetLanguage: target,
    }),
  );
}

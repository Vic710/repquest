import { isLanguageCode } from "@/lib/languages";
import { extractJsonObject } from "@/lib/parse";
import { readLimitedBytes } from "@/lib/rate-limit";
import { guardSarvamRoute } from "@/lib/sarvamGuard";
import {
  buildExcuseDestroyerPrompt,
  fallbackExcuseResponse,
  isLatinHinglishChipExcuse,
  normalizeExcuseResponse,
  type ExcusePattern,
} from "@/lib/excuseDestroyer";
import { chatComplete, isSarvamConfigured } from "@/lib/sarvam";
import { isCoachPersona } from "@/lib/userProfile";
import type { LanguageCode } from "@/lib/types";

const MODEL = "sarvam-105b" as const;

function excuseSystemPrompt(): string {
  return [
    "You are RepQuest Excuse Destroyer.",
    "Respond with JSON only — no markdown fences.",
    "Never shame the athlete. Keep reframe under two sentences.",
    "Micro-quests must be realistically completable in about two minutes.",
  ].join("\n");
}

async function callExcuseModel(
  excuse: string,
  language: LanguageCode,
  persona: string | undefined,
  temperature: number,
  romanHinglish: boolean,
): Promise<string> {
  return chatComplete({
    model: MODEL,
    temperature,
    maxTokens: 700,
    messages: [
      { role: "system", content: excuseSystemPrompt() },
      {
        role: "user",
        content: buildExcuseDestroyerPrompt(excuse, language, persona, {
          romanHinglish,
        }),
      },
    ],
  });
}

export async function POST(request: Request) {
  const blocked = await guardSarvamRoute(request, "excuse", 8_192);
  if (blocked) return blocked;

  const raw = await readLimitedBytes(request, 8_192);
  if (raw instanceof Response) return raw;

  let body: {
    excuse?: string;
    languageCode?: string;
    persona?: string;
    patternHint?: ExcusePattern;
  };
  try {
    body = JSON.parse(new TextDecoder().decode(raw)) as typeof body;
  } catch {
    return Response.json({ error: "JSON body is required" }, { status: 400 });
  }

  const excuse = body.excuse?.trim() ?? "";
  if (!excuse) {
    return Response.json({ error: "excuse is required" }, { status: 400 });
  }
  if (excuse.length > 500) {
    return Response.json({ error: "Keep the excuse under 500 characters." }, { status: 400 });
  }

  const language: LanguageCode = isLanguageCode(body.languageCode ?? "")
    ? (body.languageCode as LanguageCode)
    : "en-IN";
  const persona = isCoachPersona(body.persona) ? body.persona : body.persona?.trim();
  const romanHinglish = isLatinHinglishChipExcuse(excuse);

  try {
    if (!isSarvamConfigured()) {
      return Response.json(fallbackExcuseResponse(excuse, language, body.patternHint));
    }

    let content = await callExcuseModel(excuse, language, persona, 0.25, romanHinglish);
    let parsed = normalizeExcuseResponse(extractJsonObject(content), excuse, language);
    if (!parsed) {
      content = await callExcuseModel(excuse, language, persona, 0.2, romanHinglish);
      parsed = normalizeExcuseResponse(extractJsonObject(content), excuse, language);
    }
    if (parsed) {
      return Response.json({ ...parsed, source: "sarvam" as const });
    }
  } catch {
    // deterministic fallback below
  }

  return Response.json(fallbackExcuseResponse(excuse, language, body.patternHint));
}
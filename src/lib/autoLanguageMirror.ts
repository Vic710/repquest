import { isLanguageCode, languageInstruction, LANGUAGES } from "@/lib/languages";
import { fallbackIdentifyLanguage, identifyLanguage } from "@/lib/sarvamLab";
import type { LanguageCode } from "@/lib/types";

const MIRROR_CODES = new Set<LanguageCode>([
  "en-IN",
  "hi-IN",
  "mr-IN",
  "ta-IN",
  "te-IN",
  "bn-IN",
]);

export type LanguageMirrorResult = {
  replyLanguage: LanguageCode;
  detectedLanguage: LanguageCode;
  autoSwitched: boolean;
  lidSource: "sarvam" | "fallback";
};

function normalizeLidCode(code: string): LanguageCode {
  const trimmed = code.trim();
  if (isLanguageCode(trimmed)) return trimmed;
  return "en-IN";
}

/** Fast offline script / Hinglish heuristics before optional Sarvam LID. */
export function detectLanguageLocally(text: string): LanguageCode {
  return normalizeLidCode(fallbackIdentifyLanguage(text).language_code);
}

export function gymTalkInstruction(code: LanguageCode): string {
  const base = languageInstruction(code);
  return `${base} Reply in natural, idiomatic local gym-talk — how a spotter talks on the floor, not stiff translated English.`;
}

export function languageLabel(code: LanguageCode): string {
  return LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

/**
 * Resolve reply language for coach/doubt from user text.
 * Profile language is the fallback when text is ambiguous English.
 */
export async function resolveMirrorLanguage(
  text: string,
  profileLanguage: LanguageCode,
): Promise<LanguageMirrorResult> {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      replyLanguage: profileLanguage,
      detectedLanguage: profileLanguage,
      autoSwitched: false,
      lidSource: "fallback",
    };
  }

  let lidSource: "sarvam" | "fallback" = "fallback";
  let detected = detectLanguageLocally(trimmed);
  try {
    const lid = await identifyLanguage(trimmed);
    detected = normalizeLidCode(lid.language_code);
    lidSource = lid.source;
  } catch {
    detected = detectLanguageLocally(trimmed);
  }

  if (!MIRROR_CODES.has(detected)) {
    detected = "en-IN";
  }

  const autoSwitched = detected !== profileLanguage;
  return {
    replyLanguage: detected,
    detectedLanguage: detected,
    autoSwitched,
    lidSource,
  };
}
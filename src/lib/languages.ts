import type { LanguageCode, LanguageOption } from "@/lib/types";

export const LANGUAGES: LanguageOption[] = [
  { code: "en-IN", label: "English / Hinglish", nativeLabel: "EN" },
  { code: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी" },
  { code: "mr-IN", label: "Marathi", nativeLabel: "मराठी" },
  { code: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు" },
  { code: "bn-IN", label: "Bengali", nativeLabel: "বাংলা" },
];

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value);
}

export function languageInstruction(code: LanguageCode): string {
  switch (code) {
    case "en-IN":
      return "If the user wrote or spoke Hinglish, reply in natural Hinglish (Roman script mixed with Hindi words). If they used English, reply in punchy Indian English.";
    case "hi-IN":
      return "Reply in Hindi using Devanagari script.";
    case "mr-IN":
      return "Reply in Marathi using Devanagari script.";
    case "ta-IN":
      return "Reply in Tamil using Tamil script.";
    case "te-IN":
      return "Reply in Telugu using Telugu script.";
    case "bn-IN":
      return "Reply in Bengali using Bengali script.";
  }
}

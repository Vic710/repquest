import type { LanguageCode } from "@/lib/types";

export const COACH_VOICE_STORAGE_KEY = "rq_coach_voice";

export const DEFAULT_COACH_VOICE_ID = "shubh_enhi_companion";

export type CoachVoiceOption = {
  id: string;
  label: string;
  blurb: string;
};

export const COACH_VOICE_OPTIONS: CoachVoiceOption[] = [
  {
    id: "shubh_enhi_companion",
    label: "Shubh — Expressive Companion",
    blurb: "Lively natural male · English + Hindi",
  },
  {
    id: "sanchita_en_companion",
    label: "Sanchita — Lively Companion",
    blurb: "Natural female · English",
  },
  {
    id: "dev_en_conversational",
    label: "Dev — Casual Coach",
    blurb: "Conversational male · English",
  },
  {
    id: "ishita_enhi_companion",
    label: "Ishita — Warm Companion",
    blurb: "Warm female · English + Hindi",
  },
  {
    id: "roopa_hi_companion",
    label: "Roopa — Soft Companion",
    blurb: "Soft female · Hindi",
  },
  {
    id: "aditya_hi_conversational",
    label: "Aditya — Conversational Coach",
    blurb: "Conversational male · Hindi",
  },
];

const VALID_COACH_VOICE_IDS = new Set(COACH_VOICE_OPTIONS.map((voice) => voice.id));

const LANGUAGE_DEFAULT_SPEAKER: Partial<Record<LanguageCode, string>> = {
  "en-IN": DEFAULT_COACH_VOICE_ID,
  "hi-IN": "aditya_hi_conversational",
  "mr-IN": DEFAULT_COACH_VOICE_ID,
  "ta-IN": DEFAULT_COACH_VOICE_ID,
  "te-IN": DEFAULT_COACH_VOICE_ID,
  "bn-IN": DEFAULT_COACH_VOICE_ID,
};

export function isValidCoachVoice(id: string | null | undefined): id is string {
  if (!id) return false;
  return VALID_COACH_VOICE_IDS.has(id.trim());
}

export function getPreferredCoachVoice(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const stored = window.localStorage.getItem(COACH_VOICE_STORAGE_KEY)?.trim() ?? "";
    return isValidCoachVoice(stored) ? stored : null;
  } catch {
    return null;
  }
}

export function setPreferredCoachVoice(id: string): void {
  if (typeof window === "undefined") {
    return;
  }
  if (!isValidCoachVoice(id)) {
    return;
  }
  try {
    window.localStorage.setItem(COACH_VOICE_STORAGE_KEY, id);
  } catch {
    // ignore quota / private mode
  }
}

export function resolveSpeakerForLanguage(
  languageCode: string,
  preferredSpeaker?: string | null,
): string {
  if (isValidCoachVoice(preferredSpeaker)) {
    return preferredSpeaker;
  }
  const code = languageCode.trim() as LanguageCode;
  const mapped = LANGUAGE_DEFAULT_SPEAKER[code];
  if (mapped && isValidCoachVoice(mapped)) {
    return mapped;
  }
  return DEFAULT_COACH_VOICE_ID;
}

/** Make coaching cue text sound natural when read aloud by Bulbul. */
export function prepareTextForSpeech(text: string): string {
  let out = text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[·•]/g, ", ");

  out = out.replace(/(\d+)\s*\/\s*(\d+)/g, "$1 of $2");
  out = out.replace(/(\d+)\s*s\b/gi, "$1 seconds");
  out = out.replace(/\s*,\s*/g, ", ");

  return out.replace(/\s+/g, " ").trim();
}
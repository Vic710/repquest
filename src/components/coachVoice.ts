export const COACH_VOICE_STORAGE_KEY = "rq_coach_voice";

export const COACH_VOICE_OPTIONS = [
  { id: "shubh_enhi_companion", label: "Shubh · Expressive" },
  { id: "sanchita_en_companion", label: "Sanchita · Lively" },
  { id: "dev_en_conversational", label: "Dev · Casual" },
  { id: "ishita_enhi_companion", label: "Ishita · Warm" },
  { id: "roopa_hi_companion", label: "Roopa · Hindi Soft" },
] as const;

export type CoachVoiceId = (typeof COACH_VOICE_OPTIONS)[number]["id"];

const DEFAULT_VOICE: CoachVoiceId = "shubh_enhi_companion";

export function readCoachVoiceId(): CoachVoiceId {
  if (typeof window === "undefined") return DEFAULT_VOICE;
  try {
    const stored = window.localStorage.getItem(COACH_VOICE_STORAGE_KEY);
    if (stored && COACH_VOICE_OPTIONS.some((option) => option.id === stored)) {
      return stored as CoachVoiceId;
    }
  } catch {
    /* ignore */
  }
  return DEFAULT_VOICE;
}

export function writeCoachVoiceId(id: CoachVoiceId): void {
  try {
    window.localStorage.setItem(COACH_VOICE_STORAGE_KEY, id);
  } catch {
    /* ignore */
  }
}

export function buildCoachTtsBody(
  text: string,
  languageCode: string,
): Record<string, string> {
  return {
    text: text.trim(),
    language_code: languageCode,
    speaker: readCoachVoiceId(),
  };
}
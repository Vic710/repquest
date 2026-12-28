import type { LanguageCode } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";
import { COACH_PERSONA_LABELS } from "@/lib/userProfile";

export type CoachCallTrigger = "streak_at_risk" | "preview";

const OFFER_STORAGE_KEY = "rq_coach_call_offered_date";

export function coachDisplayName(persona: CoachPersona): string {
  return `Coach ${COACH_PERSONA_LABELS[persona]}`;
}

export function shouldOfferCoachCallChip(input: {
  onboardingCompleted: boolean;
  setsToday: number;
  streak: number;
  storageKey?: string;
}): boolean {
  if (!input.onboardingCompleted) return false;
  if (input.setsToday > 0) return false;
  if (input.streak <= 0) return false;
  if (typeof window === "undefined") return false;
  const key = input.storageKey ?? OFFER_STORAGE_KEY;
  const today = new Date().toISOString().slice(0, 10);
  if (window.sessionStorage.getItem(key) === today) return false;
  return true;
}

export function markCoachCallOffered(storageKey = OFFER_STORAGE_KEY): void {
  if (typeof window === "undefined") return;
  const today = new Date().toISOString().slice(0, 10);
  window.sessionStorage.setItem(storageKey, today);
}

export function buildCoachCallScript(language: LanguageCode, streak: number): string {
  if (language === "hi-IN") {
    return `Namaste — ${streak} din ki streak risk par hai. Paanch minute ka recovery set karein, ya mujhe apna excuse sunao.`;
  }
  if (language === "mr-IN") {
    return `Namaskar — tumchi ${streak} divasanchi streak at risk aahe. 5 minute recovery karā, kinvā excuse sanga.`;
  }
  if (language === "ta-IN") {
    return `Vanakkam — ${streak} நாள் streak risk-ல் இருக்கிறது. 5 நிமிஷ recovery செய்யலாமா?`;
  }
  if (language === "te-IN") {
    return `Namaskaram — ${streak} rojula streak risk lo undi. 5 nimisha recovery chesukondi.`;
  }
  if (language === "bn-IN") {
    return `Nomoshkar — ${streak} din er streak risk e ache. 5 minute recovery korun.`;
  }
  return `Quick check-in — your ${streak}-day streak is on the line. Hop on a 5-minute reset, or tell me your excuse.`;
}
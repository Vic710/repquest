import { buildCoachTtsBody } from "@/components/coachVoice";
import { playTtsResponse, speakWithPreferredVoice, stopAllTts } from "@/lib/ttsClient";
import type { LanguageCode, TtsResponse } from "@/lib/types";

export { stopAllTts };

export async function fetchCoachTtsAudio(
  text: string,
  languageCode: string,
): Promise<string | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildCoachTtsBody(trimmed, languageCode)),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { audioBase64?: string };
  return data.audioBase64 ?? null;
}

/** Single-channel coach preview (onboarding Hear coach, etc.). */
export async function playCoachPreview(
  text: string,
  languageCode: string,
): Promise<boolean> {
  return speakWithPreferredVoice(text, languageCode as LanguageCode).then((r) => r.ok);
}

export async function playBase64Wav(audioBase64: string): Promise<boolean> {
  const data: TtsResponse = {
    audioBase64,
    mimeType: "audio/wav",
    voiceMode: "bulbul",
    modelUsed: "bulbul:v4",
    latencyMs: 0,
  };
  return playTtsResponse(data);
}

export type CoachVoicePlayResult =
  | { ok: true }
  | { ok: false; reason: "unavailable" | "blocked"; audioBase64?: string };

export async function playCoachVoiceCue(
  text: string,
  languageCode: string,
): Promise<CoachVoicePlayResult> {
  try {
    const spoken = await speakWithPreferredVoice(text, languageCode as LanguageCode);
    if (!spoken.ok) {
      return { ok: false, reason: "unavailable" };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
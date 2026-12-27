import { buildCoachTtsBody } from "@/components/coachVoice";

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

export async function playBase64Wav(audioBase64: string): Promise<boolean> {
  const binary = atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
  const audio = new Audio(url);
  try {
    await audio.play();
    await new Promise<void>((resolve) => {
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
    });
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export type CoachVoicePlayResult =
  | { ok: true }
  | { ok: false; reason: "unavailable" | "blocked"; audioBase64?: string };

export async function playCoachVoiceCue(
  text: string,
  languageCode: string,
): Promise<CoachVoicePlayResult> {
  try {
    const audioBase64 = await fetchCoachTtsAudio(text, languageCode);
    if (!audioBase64) {
      return { ok: false, reason: "unavailable" };
    }
    const played = await playBase64Wav(audioBase64);
    if (!played) {
      return { ok: false, reason: "blocked", audioBase64 };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "unavailable" };
  }
}
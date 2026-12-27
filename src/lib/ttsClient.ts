import { activeClonedVoiceId } from "@/lib/clonedVoice";
import type { LanguageCode, TtsResponse } from "@/lib/types";
import { getPreferredCoachVoice } from "@/lib/ttsVoices";

const TTS_CACHE_MAX = 64;

const ttsCache = new Map<string, TtsResponse>();
const ttsInflight = new Map<string, Promise<TtsResponse | null>>();

export function ttsCacheKey(text: string, languageCode: LanguageCode): string {
  const clonedVoiceId = activeClonedVoiceId() ?? "";
  const coachVoice = getPreferredCoachVoice() ?? "";
  return `${text.trim()}|${languageCode}|${clonedVoiceId}|${coachVoice}`;
}

function rememberTts(key: string, value: TtsResponse): void {
  if (ttsCache.has(key)) {
    ttsCache.delete(key);
  }
  ttsCache.set(key, value);
  while (ttsCache.size > TTS_CACHE_MAX) {
    const oldest = ttsCache.keys().next().value as string | undefined;
    if (!oldest) break;
    ttsCache.delete(oldest);
  }
}

/** Test-only: reset cache state between vitest cases. */
export function resetTtsClientCacheForTests(): void {
  ttsCache.clear();
  ttsInflight.clear();
}

export function buildTtsRequestBody(text: string, languageCode: LanguageCode): Record<string, string> {
  const body: Record<string, string> = {
    text,
    language_code: languageCode,
  };
  const clonedVoiceId = activeClonedVoiceId();
  if (clonedVoiceId) {
    body.clonedVoiceId = clonedVoiceId;
  }
  const speaker = getPreferredCoachVoice();
  if (speaker) {
    body.speaker = speaker;
  }
  return body;
}

export async function requestTts(
  text: string,
  languageCode: LanguageCode,
  fetchFn: typeof fetch = fetch,
): Promise<TtsResponse | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const key = ttsCacheKey(trimmed, languageCode);
  const cached = ttsCache.get(key);
  if (cached) {
    return cached;
  }

  const inflight = ttsInflight.get(key);
  if (inflight) {
    return inflight;
  }

  const request = (async () => {
    const response = await fetchFn("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildTtsRequestBody(trimmed, languageCode)),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as TtsResponse;
    rememberTts(key, data);
    return data;
  })();

  ttsInflight.set(key, request);
  try {
    return await request;
  } finally {
    ttsInflight.delete(key);
  }
}

export async function playTtsResponse(
  data: TtsResponse,
  audioRef?: { current: HTMLAudioElement | null },
): Promise<boolean> {
  if (!data.audioBase64) return false;
  const mime = data.mimeType ?? "audio/wav";
  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  try {
    audioRef?.current?.pause();
    const audio = new Audio(url);
    if (audioRef) audioRef.current = audio;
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

export async function speakWithPreferredVoice(
  text: string,
  languageCode: LanguageCode,
  audioRef?: { current: HTMLAudioElement | null },
  fetchFn: typeof fetch = fetch,
): Promise<{ ok: boolean; voiceMode?: TtsResponse["voiceMode"] }> {
  const data = await requestTts(text, languageCode, fetchFn);
  if (!data) return { ok: false };
  const ok = await playTtsResponse(data, audioRef);
  return { ok, voiceMode: data.voiceMode };
}
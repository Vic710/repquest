import { activeClonedVoiceId } from "@/lib/clonedVoice";
import type { LanguageCode, TtsResponse } from "@/lib/types";
import { getPreferredCoachVoice } from "@/lib/ttsVoices";

/** LRU cache size for client-side TTS audio responses. */
const TTS_CACHE_MAX = 24;

const ttsCache = new Map<string, TtsResponse>();
const ttsInflight = new Map<string, Promise<TtsResponse | null>>();

let activeAudio: HTMLAudioElement | null = null;
let activeAbort: AbortController | null = null;
/** Bumped whenever playback should be invalidated (new request or stopAllTts). */
let playbackSeq = 0;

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

/** Test-only: reset cache and playback state between vitest cases. */
export function resetTtsClientCacheForTests(): void {
  ttsCache.clear();
  ttsInflight.clear();
  activeAudio = null;
  activeAbort = null;
  playbackSeq = 0;
}

export function stopAllTts(): void {
  playbackSeq += 1;
  if (activeAbort) {
    activeAbort.abort();
    activeAbort = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      /* ignore */
    }
    activeAudio = null;
  }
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

function attachPlaybackAbort(signal?: AbortSignal): AbortSignal {
  const controller = new AbortController();
  activeAbort = controller;
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  return controller.signal;
}

export async function requestTts(
  text: string,
  languageCode: LanguageCode,
  fetchFn: typeof fetch = fetch,
  options?: { signal?: AbortSignal; playbackSeqAtStart?: number },
): Promise<TtsResponse | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const seqAtStart = options?.playbackSeqAtStart;
  if (seqAtStart != null && seqAtStart !== playbackSeq) return null;

  const key = ttsCacheKey(trimmed, languageCode);
  const cached = ttsCache.get(key);
  if (cached) {
    return cached;
  }

  const inflight = ttsInflight.get(key);
  if (inflight) {
    return inflight;
  }

  const fetchSignal = options?.signal;

  const request = (async () => {
    try {
      const response = await fetchFn("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildTtsRequestBody(trimmed, languageCode)),
        signal: fetchSignal,
      });
      if (seqAtStart != null && seqAtStart !== playbackSeq) return null;
      if (!response.ok) return null;
      const data = (await response.json()) as TtsResponse;
      if (seqAtStart != null && seqAtStart !== playbackSeq) return null;
      rememberTts(key, data);
      return data;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return null;
      throw error;
    }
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
  playbackSeqAtStart?: number,
): Promise<boolean> {
  if (playbackSeqAtStart != null && playbackSeqAtStart !== playbackSeq) return false;
  if (!data.audioBase64) return false;
  const mime = data.mimeType ?? "audio/wav";
  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  try {
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    }
    audioRef?.current?.pause();
    const audio = new Audio(url);
    activeAudio = audio;
    if (audioRef) audioRef.current = audio;
    if (playbackSeqAtStart != null && playbackSeqAtStart !== playbackSeq) return false;
    await audio.play();
    if (playbackSeqAtStart != null && playbackSeqAtStart !== playbackSeq) {
      audio.pause();
      return false;
    }
    await new Promise<void>((resolve) => {
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
    });
    if (playbackSeqAtStart != null && playbackSeqAtStart !== playbackSeq) return false;
    if (activeAudio === audio) activeAudio = null;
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
  stopAllTts();
  const seq = playbackSeq;
  const signal = attachPlaybackAbort();
  const data = await requestTts(text, languageCode, fetchFn, {
    signal,
    playbackSeqAtStart: seq,
  });
  if (!data || seq !== playbackSeq) return { ok: false };
  const ok = await playTtsResponse(data, audioRef, seq);
  return { ok, voiceMode: data.voiceMode };
}

/** Onboarding / coach preview lines that use the coach speaker body but share the playback channel. */
export async function speakCoachPreviewText(
  text: string,
  languageCode: LanguageCode,
): Promise<boolean> {
  const result = await speakWithPreferredVoice(text, languageCode as LanguageCode);
  return result.ok;
}
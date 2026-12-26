const DEFAULT_COOLDOWN_MS = 4500;

export interface VoiceCueThrottlerOptions {
  cooldownMs?: number;
  now?: () => number;
  speak?: (text: string) => Promise<void>;
}

/** Throttles live TTS cues: cooldown, no overlap, clean stop/reset. */
export class VoiceCueThrottler {
  private lastSpokeAt = Number.NEGATIVE_INFINITY;
  private readonly cooldownMs: number;
  private readonly now: () => number;
  private readonly speakImpl: (text: string) => Promise<void>;
  private inflight: Promise<void> | null = null;
  private stopped = false;

  constructor(options: VoiceCueThrottlerOptions = {}) {
    this.cooldownMs = options.cooldownMs ?? DEFAULT_COOLDOWN_MS;
    this.now = options.now ?? (() => Date.now());
    this.speakImpl = options.speak ?? (async () => {});
  }

  canSpeak(at = this.now()): boolean {
    return !this.stopped && at - this.lastSpokeAt >= this.cooldownMs && this.inflight === null;
  }

  async trySpeak(text: string): Promise<boolean> {
    if (!this.canSpeak() || !text.trim()) return false;
    this.lastSpokeAt = this.now();
    this.stopped = false;
    const run = this.speakImpl(text).finally(() => {
      if (this.inflight === run) this.inflight = null;
    });
    this.inflight = run;
    await run;
    return true;
  }

  reset() {
    this.lastSpokeAt = Number.NEGATIVE_INFINITY;
    this.inflight = null;
    this.stopped = false;
  }

  stop() {
    this.stopped = true;
    this.inflight = null;
  }
}

export async function fetchBulbulAudio(
  text: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ url: string; revoke: () => void } | null> {
  const response = await fetchFn("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language_code: "en-IN" }),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as { audioBase64?: string; mimeType?: string };
  if (!data.audioBase64) return null;
  const mime = data.mimeType ?? "audio/mpeg";
  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  return { url, revoke: () => URL.revokeObjectURL(url) };
}

export function playAudioUrl(url: string, audioRef: { current: HTMLAudioElement | null }): Promise<void> {
  return new Promise((resolve, reject) => {
    audioRef.current?.pause();
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => resolve();
    audio.onerror = () => reject(new Error("audio playback failed"));
    void audio.play().catch(reject);
  });
}
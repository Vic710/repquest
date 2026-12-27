import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearClonedVoicePrefs, saveClonedVoicePrefs } from "@/lib/clonedVoice";
import {
  buildTtsRequestBody,
  playTtsResponse,
  requestTts,
  resetTtsClientCacheForTests,
  speakWithPreferredVoice,
  stopAllTts,
  ttsCacheKey,
} from "@/lib/ttsClient";
import { COACH_VOICE_STORAGE_KEY, DEFAULT_COACH_VOICE_ID } from "@/lib/ttsVoices";

const memory = new Map<string, string>();

beforeEach(() => {
  memory.clear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    },
    dispatchEvent: vi.fn(),
  });
});

describe("buildTtsRequestBody", () => {
  afterEach(() => {
    resetTtsClientCacheForTests();
    clearClonedVoicePrefs();
    vi.unstubAllGlobals();
  });

  it("omits clonedVoiceId when prefs disabled or missing", () => {
    expect(buildTtsRequestBody("Hello", "en-IN")).toEqual({
      text: "Hello",
      language_code: "en-IN",
    });
    saveClonedVoicePrefs({
      voiceId: "v1",
      voiceName: "Test",
      enabled: false,
    });
    expect(buildTtsRequestBody("Hi", "en-IN").clonedVoiceId).toBeUndefined();
  });

  it("includes clonedVoiceId when enabled", () => {
    saveClonedVoicePrefs({
      voiceId: "voice-abc",
      voiceName: "Mine",
      enabled: true,
    });
    expect(buildTtsRequestBody("Cue", "hi-IN")).toEqual({
      text: "Cue",
      language_code: "hi-IN",
      clonedVoiceId: "voice-abc",
    });
  });

  it("includes preferred coach speaker and varies cache key", () => {
    memory.set(COACH_VOICE_STORAGE_KEY, DEFAULT_COACH_VOICE_ID);
    expect(buildTtsRequestBody("Cue", "en-IN")).toEqual({
      text: "Cue",
      language_code: "en-IN",
      speaker: DEFAULT_COACH_VOICE_ID,
    });
    const keyA = ttsCacheKey("Cue", "en-IN");
    memory.set(COACH_VOICE_STORAGE_KEY, "dev_en_conversational");
    const keyB = ttsCacheKey("Cue", "en-IN");
    expect(keyA).not.toBe(keyB);
  });
});

describe("requestTts cache", () => {
  afterEach(() => {
    resetTtsClientCacheForTests();
    clearClonedVoicePrefs();
    vi.restoreAllMocks();
  });

  it("returns cached responses without a second network call", async () => {
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ audioBase64: "YWJj", mimeType: "audio/wav", voiceMode: "bulbul" }),
    } as Response);
    const first = await requestTts("Clean rep.", "en-IN", fetchFn);
    const second = await requestTts("Clean rep.", "en-IN", fetchFn);
    expect(first?.audioBase64).toBe("YWJj");
    expect(second).toEqual(first);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it("evicts the oldest entry after 24 distinct keys", async () => {
    const fetchFn = vi.fn().mockImplementation(async (_input, init) => {
      const body = JSON.parse(String(init?.body)) as { text: string };
      return {
        ok: true,
        json: async () => ({
          audioBase64: body.text,
          mimeType: "audio/wav",
          voiceMode: "bulbul",
        }),
      } as Response;
    });
    for (let i = 0; i < 24; i += 1) {
      await requestTts(`key-${i}`, "en-IN", fetchFn);
    }
    expect(fetchFn).toHaveBeenCalledTimes(24);
    await requestTts("key-0", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(24);
    await requestTts("key-24", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(25);
    await requestTts("key-0", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(26);
  });

  it("deduplicates concurrent in-flight requests for the same key", async () => {
    let resolveFirst!: (value: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      resolveFirst = resolve;
    });
    const fetchFn = vi.fn().mockReturnValue(pending);
    const payload = { audioBase64: "ZGVk", mimeType: "audio/wav", voiceMode: "bulbul" as const };
    const a = requestTts("3, 2, 1", "en-IN", fetchFn);
    const b = requestTts("3, 2, 1", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    resolveFirst({
      ok: true,
      json: async () => payload,
    } as Response);
    const [ra, rb] = await Promise.all([a, b]);
    expect(ra).toEqual(payload);
    expect(rb).toEqual(payload);
  });
});

describe("single-channel TTS playback", () => {
  const playMock = vi.fn().mockResolvedValue(undefined);
  const pauseMock = vi.fn();
  let instances: Array<{ play: typeof playMock; pause: typeof pauseMock; currentTime: number }>;

  beforeEach(() => {
    resetTtsClientCacheForTests();
    instances = [];
    playMock.mockImplementation(async function (this: {
      onended: (() => void) | null;
    }) {
      this.onended?.();
    });
    vi.stubGlobal(
      "Audio",
      vi.fn().mockImplementation(() => {
        const audio = {
          currentTime: 0,
          play: playMock,
          pause: pauseMock,
          onended: null as (() => void) | null,
          onerror: null as (() => void) | null,
        };
        instances.push(audio);
        return audio;
      }),
    );
    vi.stubGlobal("atob", (value: string) => value);
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:mock"),
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("aborts the previous in-flight fetch when a newer speak starts", async () => {
    const aborted: boolean[] = [];
    const ttsPayload = {
      audioBase64: "ZmFzdA==",
      mimeType: "audio/wav",
      voiceMode: "bulbul" as const,
      modelUsed: "bulbul:v4",
      latencyMs: 12,
    };
    const fetchFn = vi.fn().mockImplementation((_url, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          aborted.push(true);
          reject(new DOMException("aborted", "AbortError"));
        });
      });
    });

    void speakWithPreferredVoice("slow line", "en-IN", undefined, fetchFn);
    await Promise.resolve();
    stopAllTts();
    const afterBump = await requestTts("slow line", "en-IN", fetchFn, { playbackSeqAtStart: 0 });
    expect(aborted.length).toBe(1);
    expect(afterBump).toBeNull();
  });

  it("does not play when playTtsResponse seq is stale", async () => {
    stopAllTts();
    const data = {
      audioBase64: "eA==",
      mimeType: "audio/wav" as const,
      voiceMode: "bulbul" as const,
      modelUsed: "bulbul:v4",
      latencyMs: 0,
    };
    const ok = await playTtsResponse(data, undefined, 0);
    expect(ok).toBe(false);
    expect(playMock).not.toHaveBeenCalled();
  });

  it("stopAllTts pauses active audio", async () => {
    playMock.mockImplementationOnce(() => new Promise(() => undefined));
    const fetchFn = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        audioBase64: "eA==",
        mimeType: "audio/wav",
        voiceMode: "bulbul",
        modelUsed: "bulbul:v4",
        latencyMs: 0,
      }),
    } as Response);
    void speakWithPreferredVoice("cue", "en-IN", undefined, fetchFn);
    await vi.waitFor(() => expect(instances.length).toBeGreaterThan(0));
    stopAllTts();
    expect(pauseMock).toHaveBeenCalled();
  });
});
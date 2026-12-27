import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearClonedVoicePrefs, saveClonedVoicePrefs } from "@/lib/clonedVoice";
import {
  buildTtsRequestBody,
  requestTts,
  resetTtsClientCacheForTests,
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

  it("evicts the oldest entry after 64 distinct keys", async () => {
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
    for (let i = 0; i < 64; i += 1) {
      await requestTts(`key-${i}`, "en-IN", fetchFn);
    }
    expect(fetchFn).toHaveBeenCalledTimes(64);
    await requestTts("key-0", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(64);
    await requestTts("key-64", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(65);
    await requestTts("key-0", "en-IN", fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(66);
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
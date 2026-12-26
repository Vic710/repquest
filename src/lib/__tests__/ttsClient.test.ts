import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearClonedVoicePrefs, saveClonedVoicePrefs } from "@/lib/clonedVoice";
import { buildTtsRequestBody } from "@/lib/ttsClient";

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
});
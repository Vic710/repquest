import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COACH_VOICE_STORAGE_KEY,
  DEFAULT_COACH_VOICE_ID,
  getPreferredCoachVoice,
  isValidCoachVoice,
  prepareTextForSpeech,
  resolveSpeakerForLanguage,
  setPreferredCoachVoice,
} from "@/lib/ttsVoices";

const memory = new Map<string, string>();

beforeEach(() => {
  memory.clear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => memory.set(key, value),
      removeItem: (key: string) => memory.delete(key),
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("prepareTextForSpeech", () => {
  it("strips markdown and normalizes coaching shorthand", () => {
    expect(
      prepareTextForSpeech("**Set 2** · 3/3 reps · hold 10s"),
    ).toBe("Set 2, 3 of 3 reps, hold 10 seconds");
  });
});

describe("coach voice prefs", () => {
  it("validates catalog ids and persists preference", () => {
    expect(isValidCoachVoice("shubh_enhi_ads")).toBe(false);
    expect(isValidCoachVoice(DEFAULT_COACH_VOICE_ID)).toBe(true);
    setPreferredCoachVoice(DEFAULT_COACH_VOICE_ID);
    expect(memory.get(COACH_VOICE_STORAGE_KEY)).toBe(DEFAULT_COACH_VOICE_ID);
    expect(getPreferredCoachVoice()).toBe(DEFAULT_COACH_VOICE_ID);
  });

  it("resolves language defaults and honors valid preference", () => {
    expect(resolveSpeakerForLanguage("en-IN")).toBe(DEFAULT_COACH_VOICE_ID);
    expect(resolveSpeakerForLanguage("hi-IN")).toBe("aditya_hi_conversational");
    expect(resolveSpeakerForLanguage("en-IN", "dev_en_conversational")).toBe("dev_en_conversational");
    expect(resolveSpeakerForLanguage("en-IN", "invalid")).toBe(DEFAULT_COACH_VOICE_ID);
  });
});
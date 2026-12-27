import { describe, expect, it, vi } from "vitest";
import {
  COACH_VOICE_STORAGE_KEY,
  buildCoachTtsBody,
  readCoachVoiceId,
  writeCoachVoiceId,
} from "@/components/coachVoice";

describe("coachVoice", () => {
  it("defaults and persists rq_coach_voice", () => {
    const storage = new Map<string, string>();
    const local = {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    };
    vi.stubGlobal("window", { localStorage: local });

    expect(readCoachVoiceId()).toBe("shubh_enhi_companion");
    writeCoachVoiceId("dev_en_conversational");
    expect(window.localStorage.getItem(COACH_VOICE_STORAGE_KEY)).toBe("dev_en_conversational");

    const body = buildCoachTtsBody("Hello", "en-IN");
    expect(body.speaker).toBe("dev_en_conversational");
    expect(body.text).toBe("Hello");
  });
});
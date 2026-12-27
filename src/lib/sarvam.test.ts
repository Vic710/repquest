import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_COACH_VOICE_ID } from "@/lib/ttsVoices";
import { synthesizeSpeech } from "@/lib/sarvam";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SARVAM_API_KEY;
});

describe("synthesizeSpeech", () => {
  it("uses natural v4-flash settings and default companion speaker", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      expect(body.model).toBe("bulbul:v4-flash");
      expect(body.speaker).toBe(DEFAULT_COACH_VOICE_ID);
      expect(body.speech_sample_rate).toBe(24000);
      expect(body.enable_preprocessing).toBe(true);
      expect(body.output_audio_codec).toBe("mp3");
      expect(body.pace).toBe(1.0);
      expect(body.temperature).toBe(0.65);
      expect(body.text).toBe("3 of 3, 10 seconds");
      return Response.json({ audios: ["UklGRg=="] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await synthesizeSpeech({
      text: "3/3 · 10s",
      languageCode: "en-IN",
    });

    expect(result.modelUsed).toBe("bulbul:v4-flash");
    expect(result.mimeType).toBe("audio/mpeg");
    expect(result.audioBase64).toBe("UklGRg==");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("falls back to bulbul:v3 with mp3 preprocessing when v4-flash returns 400", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      if (body.model === "bulbul:v4-flash") {
        return new Response("bad speaker", { status: 400 });
      }
      expect(body.model).toBe("bulbul:v3");
      expect(body.speaker).toBe("shubh");
      expect(body.speech_sample_rate).toBe(24000);
      expect(body.enable_preprocessing).toBe(true);
      expect(body.output_audio_codec).toBe("mp3");
      return Response.json({ audios: ["UklGRg=="] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await synthesizeSpeech({
      text: "Dead hang, then pull.",
      languageCode: "en-IN",
      speaker: "dev_en_conversational",
    });

    expect(result.modelUsed).toBe("bulbul:v3");
    expect(result.mimeType).toBe("audio/mpeg");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
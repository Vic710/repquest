import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/tts/route";

const speakClonedVoice = vi.fn();
const synthesizeSpeech = vi.fn();
const isSarvamConfigured = vi.fn();

vi.mock("@/lib/sarvamLab", () => ({
  speakClonedVoice: (...args: unknown[]) => speakClonedVoice(...args),
}));

vi.mock("@/lib/sarvam", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/sarvam")>();
  return {
    ...actual,
    isSarvamConfigured: () => isSarvamConfigured(),
    synthesizeSpeech: (...args: unknown[]) => synthesizeSpeech(...args),
  };
});

afterEach(() => {
  vi.clearAllMocks();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/tts", () => {
  it("uses cloned voice when synthesis succeeds", async () => {
    isSarvamConfigured.mockReturnValue(true);
    speakClonedVoice.mockResolvedValue({
      audio_b64: "cloned-audio",
      contentType: "audio/mpeg",
      source: "sarvam",
    });

    const response = await POST(
      new Request("http://localhost/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Nice set",
          language_code: "en-IN",
          clonedVoiceId: "voice_123",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as { voiceMode: string; mimeType: string };
    expect(data.voiceMode).toBe("cloned");
    expect(data.mimeType).toBe("audio/mpeg");
    expect(synthesizeSpeech).not.toHaveBeenCalled();
  });

  it("falls back to Bulbul when cloned voice fails", async () => {
    isSarvamConfigured.mockReturnValue(true);
    speakClonedVoice.mockRejectedValue(new Error("clone down"));
    synthesizeSpeech.mockResolvedValue({
      audioBase64: "mp3-audio",
      modelUsed: "bulbul:v4-flash",
      mimeType: "audio/mpeg",
    });

    const response = await POST(
      new Request("http://localhost/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Nice set",
          language_code: "en-IN",
          clonedVoiceId: "voice_123",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as { voiceMode: string; mimeType: string };
    expect(data.voiceMode).toBe("bulbul");
    expect(data.mimeType).toBe("audio/mpeg");
    expect(synthesizeSpeech).toHaveBeenCalled();
  });

  it("passes validated speaker to synthesizeSpeech", async () => {
    isSarvamConfigured.mockReturnValue(false);
    synthesizeSpeech.mockResolvedValue({
      audioBase64: "mp3",
      modelUsed: "bulbul:v4-flash",
      mimeType: "audio/mpeg",
    });

    const response = await POST(
      new Request("http://localhost/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Drive up",
          language_code: "en-IN",
          speaker: "sanchita_en_companion",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(synthesizeSpeech).toHaveBeenCalledWith(
      expect.objectContaining({ speaker: "sanchita_en_companion" }),
    );
  });
});
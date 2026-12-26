import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sarvam/voice-clone/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

function audioFile() {
  return new File([new Uint8Array(64)], "clip.wav", { type: "audio/wav" });
}

describe("POST /api/sarvam/voice-clone", () => {
  it("creates a fallback voice when the key is missing", async () => {
    const form = new FormData();
    form.set("mode", "create");
    form.set("file", audioFile());
    form.set("name", "Gym buddy");
    form.set("language", "hi-IN");
    const response = await POST(
      new Request("http://localhost/api/sarvam/voice-clone", {
        method: "POST",
        body: form,
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { voice_id: string; source: string };
    expect(data.voice_id).toBe("fallback-voice");
    expect(data.source).toBe("fallback");
  });

  it("speaks with a fallback payload when the key is missing", async () => {
    const form = new FormData();
    form.set("mode", "speak");
    form.set("voice_id", "fallback-voice");
    form.set("text", "Dead hang, then pull.");
    form.set("language_code", "en-IN");
    const response = await POST(
      new Request("http://localhost/api/sarvam/voice-clone", {
        method: "POST",
        body: form,
      }),
    );
    const data = (await response.json()) as { contentType: string; source: string };
    expect(data.contentType).toBe("audio/mpeg");
    expect(data.source).toBe("fallback");
  });

  it("forwards create and speak calls to Sarvam when configured", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes("/voices/create")) {
        return Response.json({
          data: {
            voice_id: "svc-123",
            reference_text: "Hello coach",
            background_noise_removed: true,
          },
        });
      }
      return Response.json({ audio_b64: "SUQz" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const createForm = new FormData();
    createForm.set("mode", "create");
    createForm.set("file", audioFile());
    createForm.set("name", "Asha");
    createForm.set("language", "en-IN");
    const created = await POST(
      new Request("http://localhost/api/sarvam/voice-clone", {
        method: "POST",
        body: createForm,
      }),
    );
    expect(((await created.json()) as { voice_id: string }).voice_id).toBe("svc-123");

    const speakForm = new FormData();
    speakForm.set("mode", "speak");
    speakForm.set("voice_id", "svc-123");
    speakForm.set("text", "Lock the elbows.");
    speakForm.set("language_code", "hi-IN");
    const spoken = await POST(
      new Request("http://localhost/api/sarvam/voice-clone", {
        method: "POST",
        body: speakForm,
      }),
    );
    const data = (await spoken.json()) as { audio_b64: string; source: string };
    expect(data.audio_b64).toBe("SUQz");
    expect(data.source).toBe("sarvam");
  });
});

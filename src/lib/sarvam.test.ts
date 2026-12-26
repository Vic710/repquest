import { afterEach, describe, expect, it, vi } from "vitest";
import { synthesizeSpeech } from "@/lib/sarvam";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SARVAM_API_KEY;
});

describe("synthesizeSpeech", () => {
  it("falls back to bulbul:v3 when v4-flash returns 400", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string };
      if (body.model === "bulbul:v4-flash") {
        return new Response("bad speaker", { status: 400 });
      }
      return Response.json({ audios: ["UklGRg=="] });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await synthesizeSpeech({
      text: "Dead hang, then pull.",
      languageCode: "en-IN",
    });

    expect(result.modelUsed).toBe("bulbul:v3");
    expect(result.audioBase64).toBe("UklGRg==");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

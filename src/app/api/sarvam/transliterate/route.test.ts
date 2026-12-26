import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sarvam/transliterate/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/sarvam/transliterate", () => {
  it("falls back to the demo Hinglish ↔ Devanagari toggle", async () => {
    const response = await POST(
      new Request("http://localhost/api/sarvam/transliterate", {
        method: "POST",
        body: JSON.stringify({
          input: "Bhai, kipping band karo",
          source_language_code: "en-IN",
          target_language_code: "hi-IN",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      transliterated_text: string;
      source: string;
    };
    expect(data.source).toBe("fallback");
    expect(data.transliterated_text).toContain("भाई");
  });

  it("returns Sarvam transliteration when configured", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          transliterated_text: "भाई, किपिंग बंद करो",
          source_language_code: "en-IN",
        }),
      ),
    );
    const response = await POST(
      new Request("http://localhost/api/sarvam/transliterate", {
        method: "POST",
        body: JSON.stringify({
          input: "Bhai, kipping band karo",
          source_language_code: "en-IN",
          target_language_code: "hi-IN",
        }),
      }),
    );
    const data = (await response.json()) as { source: string; transliterated_text: string };
    expect(data.source).toBe("sarvam");
    expect(data.transliterated_text).toContain("किपिंग");
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/translate/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/translate", () => {
  it("falls back to sarvam-translate when Mayura returns 400", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const fetchMock = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { model: string };
      if (body.model === "mayura:v1") {
        return new Response("bad model", { status: 400 });
      }
      return Response.json({
        translated_text: "कोहनी बंद रखो",
        source_language_code: "en-IN",
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new Request("http://localhost/api/translate", {
        method: "POST",
        body: JSON.stringify({
          input: "Keep the elbows packed.",
          target_language_code: "hi-IN",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as { translatedText: string; modelUsed: string };
    expect(data.translatedText).toContain("कोहनी");
    expect(data.modelUsed).toBe("sarvam-translate:v1");
  });
});

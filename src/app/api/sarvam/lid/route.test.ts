import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sarvam/lid/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/sarvam/lid", () => {
  it("rejects empty input", async () => {
    const response = await POST(
      new Request("http://localhost/api/sarvam/lid", {
        method: "POST",
        body: JSON.stringify({ input: "" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("falls back to script detection when SARVAM_API_KEY is missing", async () => {
    const response = await POST(
      new Request("http://localhost/api/sarvam/lid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: "भाई, किपिंग बंद करो" }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      language_code: string;
      script_code: string;
      source: string;
    };
    expect(data.source).toBe("fallback");
    expect(data.language_code).toBe("hi-IN");
    expect(data.script_code).toBe("Deva");
  });

  it("returns Sarvam LID when the key is configured", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({ language_code: "ta-IN", script_code: "Taml" }),
      ),
    );
    const response = await POST(
      new Request("http://localhost/api/sarvam/lid", {
        method: "POST",
        body: JSON.stringify({ input: "வணக்கம்" }),
      }),
    );
    const data = (await response.json()) as { language_code: string; source: string };
    expect(data.language_code).toBe("ta-IN");
    expect(data.source).toBe("sarvam");
  });

  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await POST(
      new Request("http://localhost/api/sarvam/lid", {
        method: "POST",
        headers: { "x-cursor-identity-v2": "forged.token" },
        body: JSON.stringify({ input: "hello" }),
      }),
    );
    expect(response.status).toBe(401);
  });
});

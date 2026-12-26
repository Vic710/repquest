import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/excuse/route";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/excuse", () => {
  it("rejects empty excuse", async () => {
    const response = await POST(
      new Request("http://localhost/api/excuse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excuse: "" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("returns fallback response without SARVAM_API_KEY", async () => {
    const response = await POST(
      new Request("http://localhost/api/excuse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          excuse: "Thak gaya",
          languageCode: "hi-IN",
          patternHint: "fatigue",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      source: string;
      pattern: string;
      microQuest: { exerciseId: string };
    };
    expect(data.source).toBe("fallback");
    expect(data.pattern).toBe("fatigue");
    expect(data.microQuest.exerciseId).toBeTruthy();
  });

  it("returns structured sarvam response when model JSON is valid", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  excuseHeard: "Sore today",
                  pattern: "soreness",
                  reframe:
                    "Soreness is a cue to move gently — easy decompression keeps the habit without loading heavy.",
                  spokenReply: "Easy hang for twenty seconds — blood flow, no strain.",
                  languageCode: "en-IN",
                  microQuest: {
                    exerciseId: "pull-scapular",
                    exerciseName: "Active Hang",
                    holdSeconds: 20,
                    label: "Twenty second hang, shoulders packed.",
                  },
                }),
              },
            },
          ],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/excuse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excuse: "Sore today", languageCode: "en-IN" }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { source: string; pattern: string };
    expect(data.source).toBe("sarvam");
    expect(data.pattern).toBe("soreness");
  });
});
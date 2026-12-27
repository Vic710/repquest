import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/doubt-solver/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/doubt-solver", () => {
  it("rejects an empty question", async () => {
    const response = await POST(
      new Request("http://localhost/api/doubt-solver", {
        method: "POST",
        body: JSON.stringify({ question: "" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("returns a grounded RAG fallback when the Sarvam key is missing", async () => {
    const response = await POST(
      new Request("http://localhost/api/doubt-solver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "How to stop kipping on pull-ups?",
          language: "en-IN",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      answer: string;
      citations: { id: string; name: string }[];
      suggestedDrill: string;
      spokenScript: string;
      model: string;
    };
    expect(data.model).toBe("rag-fallback");
    expect(data.answer.length).toBeGreaterThan(10);
    expect(data.citations.length).toBeGreaterThan(0);
    expect(data.citations.length).toBeLessThanOrEqual(5);
    expect(data.suggestedDrill.length).toBeGreaterThan(0);
    expect(data.spokenScript.length).toBeGreaterThan(0);
  });

  it("returns structured Sarvam 105B conversations JSON", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  answer: "Dead hang first, then pull with the elbows. Skip the kip.",
                  citations: [
                    {
                      id: "pull-ups",
                      name: "Clean Pull-Ups",
                      category: "pull",
                      reason: "Kipping shows up on this node.",
                    },
                  ],
                  suggestedDrill: "Scapular pull-ups, 3x8",
                  spokenScript: "Dead hang first, then pull with the elbows.",
                }),
              },
            },
          ],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/doubt-solver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: "How to stop kipping on pull-ups?",
          language: "hi-IN",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { answer: string; model: string };
    expect(data.model).toBe("sarvam-105b-conversations");
    expect(data.answer).toContain("Dead hang");
  });

  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await POST(
      new Request("http://localhost/api/doubt-solver", {
        method: "POST",
        headers: { "x-cursor-identity-v2": "forged.token" },
        body: JSON.stringify({ question: "Wrists hurt on handstand?" }),
      }),
    );
    expect(response.status).toBe(401);
  });
});

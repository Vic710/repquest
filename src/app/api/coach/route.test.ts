import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/coach/route";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/coach", () => {
  it("rejects an empty body", async () => {
    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        body: JSON.stringify({ text: "" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("returns structured set JSON from Sarvam 105B conversations", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  exercise: "Clean Pull-Ups",
                  reps: 8,
                  sets: 1,
                  holdSeconds: null,
                  xpEarned: 80,
                  questDelta: 1,
                  formNote: "Last two reps kipped.",
                  coachCue: "Agle set mein dead hang se start karo, kipping mat karo.",
                  unlockedNext: false,
                  matchedNodeId: "pull-ups",
                }),
              },
            },
          ],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Aaj 8 pull ups kiye, last 2 mein kipping hui",
          language_code: "en-IN",
          mode: "set",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      kind: string;
      reps: number;
      xpEarned: number;
      matchedNodeId: string;
      modelUsed: string;
    };
    expect(data.kind).toBe("set");
    expect(data.reps).toBe(8);
    expect(data.xpEarned).toBe(80);
    expect(data.matchedNodeId).toBe("pull-ups");
    expect(data.modelUsed).toBe("sarvam-105b-conversations");
  });

  it("returns structured weekly_brief JSON from Sarvam 105B", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  win: "You logged 4 sets across 2 active days.",
                  balance: "Push led with 2 sets; Legs had none.",
                  nextFocus: "Next week, open with one legs set.",
                }),
              },
            },
          ],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "7-day stats only. Active days 2/7; sets 4; reps 32; hold 0s; verified 0. Pillars (sets): Push 2, Pull 1, Legs 0, Core 1, Skills 0.",
          language_code: "en-IN",
          mode: "weekly_brief",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      kind: string;
      weeklyBrief: { win: string; balance: string; nextFocus: string };
      answer: string;
      modelUsed: string;
    };
    expect(data.kind).toBe("weekly_brief");
    expect(data.weeklyBrief.win).toContain("4 sets");
    expect(data.answer).toMatch(/Win:/);
    expect(data.answer).toMatch(/Next focus:/);
    expect(data.modelUsed).toBe("sarvam-105b");
  });
});

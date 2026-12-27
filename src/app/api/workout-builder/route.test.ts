import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/workout-builder/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/workout-builder", () => {
  it("rejects an incomplete builder request", async () => {
    const response = await POST(
      new Request("http://localhost/api/workout-builder", {
        method: "POST",
        body: JSON.stringify({ durationMin: 15 }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("returns a structured offline routine when the Sarvam key is missing", async () => {
    const response = await POST(
      new Request("http://localhost/api/workout-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipment: "none",
          durationMin: 20,
          focus: "push",
          level: "beginner",
          language: "en-IN",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      title: string;
      durationMin: number;
      warmupNote: string;
      coachIntro: string;
      model: string;
      exercises: { name: string; sets: number; repsOrSeconds: string; restSec: number; cue: string }[];
    };
    expect(data.model).toBe("rag-fallback");
    expect(data.durationMin).toBe(20);
    expect(data.exercises.length).toBeGreaterThan(0);
    expect(data.exercises[0]?.name).toBeTruthy();
    expect(data.exercises[0]?.sets).toBeGreaterThan(0);
    expect(data.warmupNote.length).toBeGreaterThan(0);
    expect(data.coachIntro.length).toBeGreaterThan(0);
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
                  title: "20-min pull session",
                  warmupNote: "Easy hangs first.",
                  coachIntro: "Keep the ribs down.",
                  exercises: [
                    {
                      name: "Scapular Pull-Ups",
                      sets: 3,
                      repsOrSeconds: "8",
                      restSec: 60,
                      cue: "Pack the shoulders.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/workout-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipment: "pullup-bar",
          durationMin: 20,
          focus: "pull",
          level: "beginner",
          language: "en-IN",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { title: string; model: string };
    expect(data.model).toBe("sarvam-105b-conversations");
    expect(data.title).toContain("pull");
  });

  it("strips one-arm pull-up from beginner Sarvam JSON via guardrails", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  title: "20-min pull session",
                  warmupNote: "Easy hangs first.",
                  coachIntro: "Keep it honest.",
                  exercises: [
                    {
                      name: "One-Arm Pull-Up",
                      sets: 3,
                      repsOrSeconds: "10",
                      restSec: 60,
                      cue: "Too advanced.",
                    },
                    {
                      name: "Muscle-Up",
                      sets: 3,
                      repsOrSeconds: "5",
                      restSec: 90,
                      cue: "Also too advanced.",
                    },
                  ],
                }),
              },
            },
          ],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/workout-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipment: "pullup-bar",
          durationMin: 20,
          focus: "pull",
          level: "beginner",
          language: "en-IN",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      exercises: { name: string }[];
    };
    for (const exercise of data.exercises) {
      expect(exercise.name).not.toMatch(/one-arm pull/i);
      expect(exercise.name).not.toMatch(/muscle[- ]up/i);
    }
  });

  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await POST(
      new Request("http://localhost/api/workout-builder", {
        method: "POST",
        headers: { "x-cursor-identity-v2": "forged.token" },
        body: JSON.stringify({
          equipment: "none",
          durationMin: 10,
          focus: "core",
          level: "beginner",
          language: "en-IN",
        }),
      }),
    );
    expect(response.status).toBe(401);
  });
});

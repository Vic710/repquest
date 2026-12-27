import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sarvam/scan-workout/route";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  delete process.env.SARVAM_API_KEY;
});

describe("POST /api/sarvam/scan-workout", () => {
  it("returns the sample gym whiteboard in demo mode", async () => {
    const response = await POST(
      new Request("http://localhost/api/sarvam/scan-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demo: true }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      title: string;
      exercises: Array<{ name: string; sets: number; reps: number }>;
      source: string;
    };
    expect(data.source).toBe("fallback");
    expect(data.exercises[0]?.name).toMatch(/Pull-Ups/i);
    expect(data.exercises[0]?.sets).toBe(3);
    expect(data.exercises[0]?.reps).toBe(8);
  });

  it("falls back when a file is uploaded without SARVAM_API_KEY", async () => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(32)], "board.png", { type: "image/png" }));
    form.set("language", "en-IN");
    const response = await POST(
      new Request("http://localhost/api/sarvam/scan-workout", {
        method: "POST",
        body: form,
      }),
    );
    const data = (await response.json()) as { source: string; exercises: unknown[] };
    expect(data.source).toBe("fallback");
    expect(data.exercises.length).toBeGreaterThan(0);
  });

  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await POST(
      new Request("http://localhost/api/sarvam/scan-workout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-cursor-identity-v2": "forged.token",
        },
        body: JSON.stringify({ demo: true }),
      }),
    );
    expect(response.status).toBe(401);
  });
});

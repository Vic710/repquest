import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as postCoach } from "@/app/api/coach/route";
import { POST as postProfile } from "@/app/api/profile/route";
import { POST as postTts } from "@/app/api/tts/route";
import { POST as postLid } from "@/app/api/sarvam/lid/route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("production caller auth on Sarvam and mutating routes", () => {
  it("returns 401 for coach in production without verified caller", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await postCoach(
      new Request("http://localhost/api/coach", {
        method: "POST",
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("returns 401 for tts in production without verified caller", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await postTts(
      new Request("http://localhost/api/tts", {
        method: "POST",
        body: JSON.stringify({ text: "Good set!" }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("returns 401 for profile POST in production without verified caller", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await postProfile(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coachPersona: "gym_bro" }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("returns 401 for sarvam lid in production without verified caller", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await postLid(
      new Request("http://localhost/api/sarvam/lid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: "namaste" }),
      }),
    );
    expect(response.status).toBe(401);
  });
});
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getState } from "@/app/api/state/route";
import { POST as postCoach } from "@/app/api/coach/route";
import { POST as postProfile } from "@/app/api/profile/route";
import { POST as postTts } from "@/app/api/tts/route";
import { POST as postLid } from "@/app/api/sarvam/lid/route";
import { POST as postVoiceClone } from "@/app/api/sarvam/voice-clone/route";
import { POST as postLog } from "@/app/api/logs/route";
import { resetDbForTests } from "@/lib/db";
import { GUEST_COOKIE_NAME } from "@/lib/guestSession";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-guest-auth-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

function productionEnv() {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CURSOR_APP_ID", "app_test");
  vi.stubEnv("REPQUEST_SESSION_SECRET", "unit-test-session-secret");
}

describe("production public guest sessions", () => {
  it("returns 200 with HttpOnly rq_guest for /api/state without Cursor identity", async () => {
    productionEnv();
    const response = await getState(new Request("http://localhost/api/state"));
    expect(response.status).toBe(200);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${GUEST_COOKIE_NAME}=guest:`);
    expect(setCookie.toLowerCase()).toContain("httponly");
    const state = (await response.json()) as { profile: { userId: string } };
    expect(state.profile.userId).toMatch(/^guest:/);
  });

  it("reuses the same guest athlete when rq_guest is valid", async () => {
    productionEnv();
    const first = await getState(new Request("http://localhost/api/state"));
    const setCookie = first.headers.get("set-cookie") ?? "";
    const value = setCookie.split(";")[0].split("=")[1];
    const stateA = (await first.json()) as { profile: { userId: string } };

    const second = await getState(
      new Request("http://localhost/api/state", {
        headers: { cookie: `${GUEST_COOKIE_NAME}=${value}` },
      }),
    );
    expect(second.status).toBe(200);
    expect(second.headers.get("set-cookie")).toBeNull();
    const stateB = (await second.json()) as { profile: { userId: string } };
    expect(stateB.profile.userId).toBe(stateA.profile.userId);
  });

  it("rotates rq_guest when the cookie signature is tampered", async () => {
    productionEnv();
    const response = await getState(
      new Request("http://localhost/api/state", {
        headers: {
          cookie: `${GUEST_COOKIE_NAME}=guest:11111111-1111-4111-8111-111111111111.tampered`,
        },
      }),
    );
    expect(response.status).toBe(200);
    const setCookie = response.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${GUEST_COOKIE_NAME}=guest:`);
    expect(setCookie).not.toContain("tampered");
  });

  it("returns 401 for coach POST without an established guest cookie", async () => {
    productionEnv();
    const response = await postCoach(
      new Request("http://localhost/api/coach", {
        method: "POST",
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );
    expect(response.status).toBe(401);
  });

  it("returns 401 for forged x-cursor-identity-v2 on coach", async () => {
    productionEnv();
    const response = await postCoach(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { "x-cursor-identity-v2": "not.a.valid.jwt" },
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );
    expect(response.status).toBe(401);
    const body = (await response.json()) as { reason?: string };
    expect(body.reason).toBeTruthy();
    expect(body.reason).not.toBe("missing_header");
  });

  it("allows public visitors to log sets with a guest cookie", async () => {
    productionEnv();
    const state = await getState(new Request("http://localhost/api/state"));
    const setCookie = state.headers.get("set-cookie") ?? "";
    const value = setCookie.split(";")[0].split("=")[1];

    const logged = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `${GUEST_COOKIE_NAME}=${value}`,
        },
        body: JSON.stringify({
          exerciseName: "Push-Ups",
          exerciseId: "push-standard",
          reps: 8,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    expect(logged.status).toBe(200);
  });
});

describe("production caller auth on Sarvam and mutating routes (guest)", () => {
  it("does not return 401 for coach in production with guest session", async () => {
    productionEnv();
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  exercise: "Pull-Ups",
                  reps: 8,
                  sets: 1,
                  holdSeconds: null,
                  xpEarned: 80,
                  questDelta: 1,
                  formNote: "Clean.",
                  coachCue: "Nice.",
                  unlockedNext: false,
                  matchedNodeId: "pull-ups",
                }),
              },
            },
          ],
        }),
      ),
    );
    const state = await getState(new Request("http://localhost/api/state"));
    const cookie = state.headers.get("set-cookie") ?? "";
    const value = cookie.split(";")[0].split("=")[1];

    const response = await postCoach(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { cookie: `${GUEST_COOKIE_NAME}=${value}` },
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );
    expect(response.status).not.toBe(401);
    vi.unstubAllGlobals();
    delete process.env.SARVAM_API_KEY;
  });

  it("does not return 401 for tts in production with guest session", async () => {
    productionEnv();
    process.env.SARVAM_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          audios: [{ audio_base64: "UklGRiQ" }],
        }),
      ),
    );
    const state = await getState(new Request("http://localhost/api/state"));
    const value = (state.headers.get("set-cookie") ?? "").split(";")[0].split("=")[1];

    const response = await postTts(
      new Request("http://localhost/api/tts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `${GUEST_COOKIE_NAME}=${value}`,
        },
        body: JSON.stringify({ text: "Good set!" }),
      }),
    );
    expect(response.status).not.toBe(401);
    vi.unstubAllGlobals();
    delete process.env.SARVAM_API_KEY;
  });

  it("returns 200 for profile POST in production with guest session", async () => {
    productionEnv();
    const state = await getState(new Request("http://localhost/api/state"));
    const value = (state.headers.get("set-cookie") ?? "").split(";")[0].split("=")[1];

    const response = await postProfile(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `${GUEST_COOKIE_NAME}=${value}`,
        },
        body: JSON.stringify({ coachPersona: "gym_bro" }),
      }),
    );
    expect(response.status).toBe(200);
  });

  it("returns 200 for sarvam lid in production with guest session", async () => {
    productionEnv();
    const state = await getState(new Request("http://localhost/api/state"));
    const value = (state.headers.get("set-cookie") ?? "").split(";")[0].split("=")[1];

    const response = await postLid(
      new Request("http://localhost/api/sarvam/lid", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `${GUEST_COOKIE_NAME}=${value}`,
        },
        body: JSON.stringify({ input: "namaste" }),
      }),
    );
    expect(response.status).toBe(200);
  });

  it("returns 401 for voice-clone in production without verified Cursor identity", async () => {
    productionEnv();
    const state = await getState(new Request("http://localhost/api/state"));
    const value = (state.headers.get("set-cookie") ?? "").split(";")[0].split("=")[1];
    const form = new FormData();
    form.set("mode", "speak");
    form.set("voice_id", "fallback-voice");
    form.set("text", "Test");
    form.set("language_code", "en-IN");

    const response = await postVoiceClone(
      new Request("http://localhost/api/sarvam/voice-clone", {
        method: "POST",
        headers: { cookie: `${GUEST_COOKIE_NAME}=${value}` },
        body: form,
      }),
    );
    expect(response.status).toBe(401);
  });
});
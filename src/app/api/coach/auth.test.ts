import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getState } from "@/app/api/state/route";
import { POST } from "@/app/api/coach/route";
import { resetDbForTests } from "@/lib/db";
import { GUEST_COOKIE_NAME } from "@/lib/guestSession";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-coach-auth-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  delete process.env.SARVAM_API_KEY;
});

describe("coach route caller checks", () => {
  it("allows the local simulated viewer outside production", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("CURSOR_APP_ID", "");
    vi.stubEnv("VERCEL", "");

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        body: JSON.stringify({ text: "" }),
      }),
    );

    expect(response.status).toBe(400);
  });

  it("allows guest visitors in production when Cursor identity is absent", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("REPQUEST_SESSION_SECRET", "unit-test-session-secret");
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
    const value = (state.headers.get("set-cookie") ?? "").split(";")[0].split("=")[1];

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { cookie: `${GUEST_COOKIE_NAME}=${value}` },
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );

    expect(response.status).toBe(200);
  });

  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    vi.stubEnv("VERCEL", "");

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { "x-cursor-identity-v2": "forged.jwt.token" },
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );

    expect(response.status).toBe(401);
  });
});
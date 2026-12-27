import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getState } from "@/app/api/state/route";
import { POST as postLog } from "@/app/api/logs/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-state-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

describe("GET /api/state", () => {
  it("hydrates a fresh profile with streak 0 and a 30-day heatmap", async () => {
    const response = await getState(new Request("http://localhost/api/state"));
    expect(response.status).toBe(200);
    const state = (await response.json()) as {
      profile: { userId: string; currentStreak: number; xp: number; dailyTargetSets: number };
      heatmap: unknown[];
      todaySets: unknown[];
      player: { streak: number };
    };
    expect(state.profile.userId).toBe("local-athlete");
    expect(state.profile.currentStreak).toBe(0);
    expect(state.player.streak).toBe(0);
    expect(state.profile.xp).toBe(0);
    expect(state.profile.dailyTargetSets).toBe(3);
    expect(state.heatmap).toHaveLength(30);
    expect(state.todaySets).toEqual([]);
  });

  it("isolates athletes by x-repquest-user", async () => {
    const logged = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-repquest-user": "athlete-a",
        },
        body: JSON.stringify({
          exerciseName: "Push-Ups",
          exerciseId: "push-standard",
          reps: 10,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    expect(logged.status).toBe(200);

    const athleteA = await getState(
      new Request("http://localhost/api/state", {
        headers: { "x-repquest-user": "athlete-a" },
      }),
    );
    const athleteB = await getState(
      new Request("http://localhost/api/state", {
        headers: { "x-repquest-user": "athlete-b" },
      }),
    );
    const stateA = (await athleteA.json()) as {
      profile: { userId: string; currentStreak: number };
      todaySets: unknown[];
    };
    const stateB = (await athleteB.json()) as {
      profile: { userId: string; currentStreak: number };
      todaySets: unknown[];
    };
    expect(stateA.profile.userId).toBe("athlete-a");
    expect(stateA.profile.currentStreak).toBe(1);
    expect(stateA.todaySets).toHaveLength(1);
    expect(stateB.profile.userId).toBe("athlete-b");
    expect(stateB.profile.currentStreak).toBe(0);
    expect(stateB.todaySets).toHaveLength(0);
  });

  it("mints a guest session in production when Cursor identity is absent", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    vi.stubEnv("REPQUEST_SESSION_SECRET", "unit-test-session-secret");
    const response = await getState(new Request("http://localhost/api/state"));
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toContain("rq_guest=guest:");
  });
});

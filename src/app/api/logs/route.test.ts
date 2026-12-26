import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getState } from "@/app/api/state/route";
import { POST as postLog } from "@/app/api/logs/route";
import { POST as postOnboarding } from "@/app/api/onboarding/route";
import { POST as postPlanDay } from "@/app/api/plan-days/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-api-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

describe("athlete persistence routes", () => {
  it("hydrates a local athlete and records a set with a PR", async () => {
    const stateResponse = await getState(new Request("http://localhost/api/state"));
    expect(stateResponse.status).toBe(200);
    const initial = (await stateResponse.json()) as {
      profile: { userId: string; xp: number };
      heatmap: unknown[];
    };
    expect(initial.profile.userId).toBe("local-athlete");
    expect(initial.heatmap).toHaveLength(30);

    const logResponse = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Clean Pull-Ups",
          exerciseId: "pull-ups",
          reps: 8,
          sets: 1,
          source: "quick_chip",
          transcript: "Aaj 8 pull ups kiye",
          languageCode: "en-IN",
        }),
      }),
    );
    expect(logResponse.status).toBe(200);
    const logged = (await logResponse.json()) as {
      isNewPR: boolean;
      log: { xpEarned: number };
      state: { profile: { xp: number }; recentLogs: { exerciseName: string }[] };
    };
    expect(logged.isNewPR).toBe(true);
    expect(logged.log.xpEarned).toBe(80);
    expect(logged.state.profile.xp).toBe(initial.profile.xp + logged.log.xpEarned);
    expect(logged.state.recentLogs[0]?.exerciseName).toBe("Clean Pull-Ups");
  });

  it("saves onboarding choices", async () => {
    const response = await postOnboarding(
      new Request("http://localhost/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: "handstand",
          level: "intermediate",
          preferredLanguage: "hi-IN",
          dailyTargetSets: 4,
          onboardingCompleted: true,
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      profile: {
        goal: string;
        preferredLanguage: string;
        onboardingCompleted: boolean;
      };
    };
    expect(data.profile.goal).toBe("handstand");
    expect(data.profile.preferredLanguage).toBe("hi-IN");
    expect(data.profile.onboardingCompleted).toBe(true);
  });

  it("persists a completed plan day and returns it from state", async () => {
    const response = await postPlanDay(
      new Request("http://localhost/api/plan-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayNumber: 2 }),
      }),
    );
    expect(response.status).toBe(200);
    const saved = (await response.json()) as { completedDays: number[] };
    expect(saved.completedDays).toEqual([2]);

    const stateResponse = await getState(new Request("http://localhost/api/state"));
    const state = (await stateResponse.json()) as { completedDays: number[] };
    expect(state.completedDays).toEqual([2]);
  });

  it("returns 401 in production when the caller is not verified", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await getState(new Request("http://localhost/api/state"));
    expect(response.status).toBe(401);
  });
});

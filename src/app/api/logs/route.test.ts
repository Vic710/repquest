import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getState } from "@/app/api/state/route";
import { DELETE as deleteLog, POST as postLog } from "@/app/api/logs/route";
import { insertSetLog, ensureProfile } from "@/lib/db";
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
      profile: { userId: string; xp: number; currentStreak: number };
      heatmap: unknown[];
    };
    expect(initial.profile.userId).toBe("local-athlete");
    expect(initial.profile.currentStreak).toBe(0);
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
      state: { profile: { xp: number; currentStreak: number }; recentLogs: { exerciseName: string }[] };
    };
    expect(logged.isNewPR).toBe(true);
    expect(logged.log.xpEarned).toBe(80);
    expect(logged.state.profile.xp).toBe(initial.profile.xp + logged.log.xpEarned);
    expect(logged.state.profile.currentStreak).toBe(1);
    expect(logged.state.recentLogs[0]?.exerciseName).toBe("Clean Pull-Ups");
  });

  it("returns 400 for malformed JSON", async () => {
    const response = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{not-json",
      }),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string };
    expect(body.error).toBe("Invalid JSON body");
  });

  it("clamps inflated reps and sets on POST", async () => {
    const response = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Push-Ups",
          exerciseId: "push-standard",
          reps: 9999,
          sets: 99,
          source: "manual",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { log: { reps: number; sets: number; xpEarned: number } };
    expect(data.log.reps).toBe(500);
    expect(data.log.sets).toBe(50);
    expect(data.log.xpEarned).toBeLessThan(9999 * 50 * 10);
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

  it("deletes a set log and recomputes XP, PRs, and streak for that athlete only", async () => {
    const first = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Clean Pull-Ups",
          exerciseId: "pull-ups",
          reps: 6,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    const second = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Clean Pull-Ups",
          exerciseId: "pull-ups",
          reps: 10,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    const secondBody = (await second.json()) as {
      log: { id: string; xpEarned: number };
      state: { profile: { xp: number } };
    };
    expect(first.status).toBe(200);

    ensureProfile("other-athlete");
    insertSetLog({
      userId: "other-athlete",
      exerciseId: "pull-ups",
      exerciseName: "Clean Pull-Ups",
      reps: 12,
      sets: 1,
      holdSeconds: null,
      rpe: null,
      xpEarned: 80,
      source: "manual",
      transcript: "",
      coachCue: "",
      languageCode: "en-IN",
      isNewPr: true,
    });

    const deleted = await deleteLog(
      new Request(`http://localhost/api/logs?id=${secondBody.log.id}`, { method: "DELETE" }),
    );
    expect(deleted.status).toBe(200);
    const undone = (await deleted.json()) as {
      state: {
        profile: { xp: number; currentStreak: number };
        personalRecords: { exerciseName: string; bestReps: number }[];
        recentLogs: { id: string; isNewPr: boolean; reps: number }[];
      };
    };
    expect(undone.state.recentLogs).toHaveLength(1);
    expect(undone.state.recentLogs[0]?.reps).toBe(6);
    expect(undone.state.recentLogs[0]?.isNewPr).toBe(true);
    expect(undone.state.personalRecords[0]?.bestReps).toBe(6);
    expect(undone.state.profile.xp).toBe(980 + 80);
    expect(undone.state.profile.currentStreak).toBe(1);

    const foreign = await deleteLog(
      new Request("http://localhost/api/logs?id=missing-log", { method: "DELETE" }),
    );
    expect(foreign.status).toBe(400);
  });

  it("returns a fresh profile streak to 0 after undoing the only set", async () => {
    const logged = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Push-Ups",
          exerciseId: "push-standard",
          reps: 10,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    const loggedBody = (await logged.json()) as {
      log: { id: string };
      state: { profile: { currentStreak: number } };
    };
    expect(loggedBody.state.profile.currentStreak).toBe(1);

    const deleted = await deleteLog(
      new Request(`http://localhost/api/logs?id=${loggedBody.log.id}`, { method: "DELETE" }),
    );
    expect(deleted.status).toBe(200);
    const undone = (await deleted.json()) as {
      state: { profile: { currentStreak: number; longestStreak: number } };
    };
    expect(undone.state.profile.currentStreak).toBe(0);
    expect(undone.state.profile.longestStreak).toBe(0);
  });

  it("persists a video-verified set with +50% XP bonus", async () => {
    const logResponse = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Push-Up",
          exerciseId: "push-standard",
          reps: 8,
          sets: 1,
          source: "form_checker",
          verified: true,
          formScore: 91,
          verificationMethod: "video_pose",
        }),
      }),
    );
    expect(logResponse.status).toBe(200);
    const logged = (await logResponse.json()) as {
      xpBonus: number;
      log: { xpEarned: number; verified?: boolean; formScore?: number | null };
      state: { recentLogs: { verified: boolean; formScore: number | null }[] };
    };
    expect(logged.log.xpEarned).toBe(75);
    expect(logged.xpBonus).toBe(25);
    expect(logged.log.verified).toBe(true);
    expect(logged.log.formScore).toBe(91);
    expect(logged.state.recentLogs[0]?.verified).toBe(true);
  });

  it("rejects invalid formScore when verified is true", async () => {
    const logResponse = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Push-Up",
          reps: 8,
          verified: true,
          formScore: 999,
        }),
      }),
    );
    expect(logResponse.status).toBe(400);
  });

  it("mints a guest profile in production without Cursor identity", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    vi.stubEnv("REPQUEST_SESSION_SECRET", "unit-test-session-secret");
    const response = await getState(new Request("http://localhost/api/state"));
    expect(response.status).toBe(200);
    const state = (await response.json()) as { profile: { userId: string } };
    expect(state.profile.userId).toMatch(/^guest:/);
  });
});

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  activityDaysFromLogsAndCheckIns,
  canLogRestDay,
  restDaysInWindow,
} from "@/lib/checkIn";
import { recordDailyCheckIn } from "@/lib/checkInDb";
import { ensureProfile, insertSetLog, resetDbForTests } from "@/lib/db";
import { streakFromWorkoutDays } from "@/lib/habit";
import { recomputeAthleteFromLogs } from "@/lib/recompute";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-checkin-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("daily check-in streak", () => {
  it("counts a logged rest day as streak activity", () => {
    const days = activityDaysFromLogsAndCheckIns(
      ["2026-12-24", "2026-12-26"],
      [{ date: "2026-12-25", kind: "rest" }],
    );
    expect(streakFromWorkoutDays(days, "2026-12-26")).toEqual({
      currentStreak: 3,
      longestStreak: 3,
    });
  });

  it("breaks the streak when a rest day is missing", () => {
    const days = activityDaysFromLogsAndCheckIns(["2026-12-24", "2026-12-26"], []);
    expect(streakFromWorkoutDays(days, "2026-12-26").currentStreak).toBe(1);
  });

  it("caps rest days at two in a rolling week", () => {
    const checkIns = [
      { date: "2026-12-24", kind: "rest" as const },
      { date: "2026-12-25", kind: "rest" as const },
    ];
    expect(restDaysInWindow(checkIns, "2026-12-26")).toBe(2);
    expect(canLogRestDay(checkIns, "2026-12-26").allowed).toBe(false);
    expect(canLogRestDay(checkIns, "2026-12-26").remaining).toBe(0);
  });

  it("lets a rest day keep a live streak after a logged workout", () => {
    const userId = "athlete-checkin";
    ensureProfile(userId);
    insertSetLog({
      userId,
      exerciseId: "push-standard",
      exerciseName: "Push-Ups",
      reps: 10,
      sets: 1,
      holdSeconds: null,
      rpe: null,
      xpEarned: 20,
      source: "manual",
      transcript: "set",
      coachCue: "ok",
      languageCode: "en-IN",
      isNewPr: false,
    });
    const trained = recordDailyCheckIn(userId, "trained", "2026-12-30");
    expect(trained.ok).toBe(true);
    const rest = recordDailyCheckIn(userId, "rest", "2026-12-31");
    expect(rest.ok).toBe(true);
    const snapshot = recomputeAthleteFromLogs(userId);
    expect(snapshot.profile.currentStreak).toBeGreaterThanOrEqual(1);
  });

  it("rejects a third rest day inside seven days", () => {
    const userId = "athlete-rest-cap";
    ensureProfile(userId);
    expect(recordDailyCheckIn(userId, "rest", "2026-12-28").ok).toBe(true);
    expect(recordDailyCheckIn(userId, "rest", "2026-12-29").ok).toBe(true);
    const third = recordDailyCheckIn(userId, "rest", "2026-12-30");
    expect(third.ok).toBe(false);
    if (!third.ok) {
      expect(third.error).toMatch(/capped/i);
    }
  });
});

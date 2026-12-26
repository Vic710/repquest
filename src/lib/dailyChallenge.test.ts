import { describe, expect, it } from "vitest";
import {
  DAILY_CHALLENGE_XP,
  dailyChallengeForDate,
  isDailyChallengeComplete,
} from "@/lib/dailyChallenge";
import { completeDailyChallenge, ensureUserProfile, getUserProfile } from "@/lib/userProfileDb";
import { ensureProfile, listSetLogs, resetDbForTests } from "@/lib/db";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach } from "vitest";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-daily-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("daily micro-challenge", () => {
  it("uses accurate exercise ids for dead hang and diamond push-up challenges", () => {
    const ids = new Set(
      Array.from({ length: 14 }, (_, index) => {
        const day = `2026-01-${String(index + 1).padStart(2, "0")}`;
        return dailyChallengeForDate(day).exerciseId;
      }),
    );
    expect(ids.has("pull-dead-hang")).toBe(true);
    expect(ids.has("push-diamond")).toBe(true);
  });

  it("rotates deterministically by date", () => {
    const a = dailyChallengeForDate("2026-12-26");
    const b = dailyChallengeForDate("2026-12-26");
    const c = dailyChallengeForDate("2026-12-27");
    expect(a.title).toBe(b.title);
    expect(a.id).toContain("2026-12-26");
    expect(c.title).not.toBe(a.title);
  });

  it("cannot claim +25 XP twice on the same day", () => {
    const userId = "athlete-daily";
    ensureProfile(userId);
    ensureUserProfile(userId);
    const date = "2026-12-26";
    const first = completeDailyChallenge(userId, date);
    const second = completeDailyChallenge(userId, date);
    expect(first.alreadyCompleted).toBe(false);
    expect(second.alreadyCompleted).toBe(true);
    const logs = listSetLogs(userId);
    const challengeLogs = logs.filter((log) => log.transcript.includes("Daily micro-challenge"));
    expect(challengeLogs).toHaveLength(1);
    expect(challengeLogs[0]?.xpEarned).toBe(DAILY_CHALLENGE_XP);
    expect(getUserProfile(userId)?.dailyChallengeCompletedDate).toBe(date);
    expect(isDailyChallengeComplete(date, date)).toBe(true);
  });
});
import { describe, expect, it, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  buildLeaderboardStats,
  countVerifiedSetsForUser,
  ensureProfile,
  insertSetLog,
  listLeaderboardEntries,
  resetDbForTests,
  upsertLeaderboardEntry,
  updateProfile,
} from "@/lib/db";
import {
  normalizeLeaderboardHandle,
  normalizeProofUrl,
} from "@/lib/leaderboard";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-leaderboard-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("leaderboard validation", () => {
  it("accepts valid handles and https proof urls", () => {
    expect(normalizeLeaderboardHandle("v")).toBeNull();
    expect(normalizeLeaderboardHandle("vk")).toBe("vk");
    expect(normalizeLeaderboardHandle("athlete_01")).toBe("athlete_01");
    expect(normalizeProofUrl("http://evil.com")).toBeNull();
    expect(normalizeProofUrl("https://example.com/proof.mp4")).toContain("https://");
  });
});

describe("leaderboard db", () => {
  it("upserts stats from the athlete profile and verified logs", () => {
    const userId = "local-athlete";
    ensureProfile(userId);
    updateProfile(userId, { xp: 1500, rank: "Warrior", currentStreak: 4 });
    insertSetLog({
      userId,
      exerciseId: "pull-ups",
      exerciseName: "Pull-Ups",
      reps: 8,
      sets: 2,
      holdSeconds: null,
      rpe: null,
      xpEarned: 40,
      source: "guided",
      transcript: "",
      coachCue: "",
      languageCode: "en-IN",
      isNewPr: true,
      verified: true,
    });

    expect(countVerifiedSetsForUser(userId)).toBe(2);
    const stats = buildLeaderboardStats(userId);
    expect(stats.xp).toBe(1500);
    expect(stats.verifiedSets).toBe(2);

    const posted = upsertLeaderboardEntry({
      userId,
      handle: "DemoAthlete",
      proofUrl: "https://example.com/set-proof",
    });
    expect("error" in posted).toBe(false);
    if ("error" in posted) return;

    expect(posted.xp).toBe(1500);
    expect(posted.streakDays).toBe(4);
    expect(posted.proofUrl).toContain("https://");

    const all = listLeaderboardEntries();
    expect(all[0]?.handle).toBe("DemoAthlete");

    const verifiedOnly = listLeaderboardEntries({ verifiedOnly: true });
    expect(verifiedOnly).toHaveLength(1);
  });

  it("rejects invalid handle on upsert", () => {
    const result = upsertLeaderboardEntry({
      userId: "local-athlete",
      handle: "x",
    });
    expect(result).toEqual({ error: "invalid_handle" });
  });
});
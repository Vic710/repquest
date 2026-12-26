import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ensureProfile,
  insertSetLog,
  listSetLogs,
  resetDbForTests,
  updateProfile,
} from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-db-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("sqlite persistence", () => {
  it("creates an isolated profile per user", () => {
    const first = ensureProfile("athlete-a");
    const second = ensureProfile("athlete-b");
    updateProfile("athlete-a", { xp: 1200, displayName: "Asha" });

    expect(first.userId).toBe("athlete-a");
    expect(second.xp).toBe(980);
    expect(ensureProfile("athlete-a").displayName).toBe("Asha");
    expect(ensureProfile("athlete-b").displayName).toBe("Athlete");
  });

  it("keeps set logs scoped to the athlete who logged them", () => {
    ensureProfile("athlete-a");
    ensureProfile("athlete-b");
    insertSetLog({
      userId: "athlete-a",
      exerciseId: "pull-ups",
      exerciseName: "Clean Pull-Ups",
      reps: 8,
      sets: 1,
      holdSeconds: null,
      rpe: null,
      xpEarned: 80,
      source: "voice",
      transcript: "8 pull ups",
      coachCue: "Dead hang.",
      languageCode: "en-IN",
      isNewPr: true,
    });

    expect(listSetLogs("athlete-a")).toHaveLength(1);
    expect(listSetLogs("athlete-b")).toHaveLength(0);
  });
});

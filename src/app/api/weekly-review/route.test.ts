import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/weekly-review/route";
import {
  ensureProfile,
  insertFormCheck,
  insertSetLog,
  resetDbForTests,
  saveCompletedPlanDays,
  updateProfile,
} from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-weekly-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
  delete process.env.SARVAM_API_KEY;
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  delete process.env.SARVAM_API_KEY;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function seedAthlete() {
  ensureProfile("local-athlete");
  updateProfile("local-athlete", {
    displayName: "Asha",
    currentStreak: 3,
    preferredLanguage: "hi-IN",
  });
  saveCompletedPlanDays("local-athlete", [1, 2, 3]);
  insertSetLog({
    userId: "local-athlete",
    exerciseId: "pull-ups",
    exerciseName: "Clean Pull-Ups",
    reps: 8,
    sets: 15,
    holdSeconds: null,
    rpe: 7,
    xpEarned: 80,
    source: "manual",
    transcript: "15 pull up sets",
    coachCue: "Dead hang first.",
    languageCode: "en-IN",
    isNewPr: true,
  });
  insertFormCheck({
    userId: "local-athlete",
    exerciseName: "Clean Pull-Ups",
    formScore: 91,
    repsDetected: 6,
    phase: "TOP",
    telemetryJson: "{}",
    sarvamCritique: "Lock the elbows.",
  });
}

describe("GET /api/weekly-review", () => {
  it("returns real 7-day quest stats for the local athlete", async () => {
    seedAthlete();
    const response = await GET(new Request("http://localhost/api/weekly-review"));
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      statsSummary: { setsThisWeek: number; currentStreak: number; bestFormScore: number };
      quests: { id: string; completed: boolean }[];
      languageCode: string;
    };
    expect(data.statsSummary.setsThisWeek).toBe(15);
    expect(data.statsSummary.currentStreak).toBe(3);
    expect(data.statsSummary.bestFormScore).toBe(91);
    expect(data.quests).toHaveLength(4);
    expect(data.quests.every((quest) => quest.completed)).toBe(true);
    expect(data.languageCode).toBe("hi-IN");
  });
});

describe("POST /api/weekly-review", () => {
  it("returns a fallback review when SARVAM_API_KEY is missing", async () => {
    seedAthlete();
    const response = await POST(
      new Request("http://localhost/api/weekly-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageCode: "hi-IN" }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      reviewText: string;
      languageCode: string;
      model: string;
      statsSummary: { setsThisWeek: number };
    };
    expect(data.model).toBe("fallback");
    expect(data.languageCode).toBe("hi-IN");
    expect(data.reviewText).toContain("सेट");
    expect(data.statsSummary.setsThisWeek).toBe(15);
  });

  it("asks Sarvam 105B conversations for a grounded weekly review", async () => {
    seedAthlete();
    process.env.SARVAM_API_KEY = "test-key";
    const fetchMock = vi.fn(async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                reviewText: "Asha, 15 sets this week. Streak locked. Next pull-up set now.",
              }),
            },
          },
        ],
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const response = await POST(
      new Request("http://localhost/api/weekly-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language_code: "en-IN" }),
      }),
    );
    expect(response.status).toBe(200);
    const data = (await response.json()) as { reviewText: string; model: string };
    expect(data.model).toBe("sarvam-105b-conversations");
    expect(data.reviewText).toContain("15 sets");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const payload = JSON.parse(String(init.body)) as { model: string };
    expect(payload.model).toBe("sarvam-105b-conversations");
  });

  it("rejects oversized weekly review payloads", async () => {
    const response = await POST(
      new Request("http://localhost/api/weekly-review", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "content-length": "9000",
        },
        body: JSON.stringify({ languageCode: "en-IN" }),
      }),
    );
    expect(response.status).toBe(413);
  });

  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    vi.stubEnv("VERCEL", "");

    const response = await POST(
      new Request("http://localhost/api/weekly-review", {
        method: "POST",
        headers: { "x-cursor-identity-v2": "forged.token" },
        body: JSON.stringify({ languageCode: "en-IN" }),
      }),
    );
    expect(response.status).toBe(401);
  });
});

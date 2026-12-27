import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postOnboarding } from "@/app/api/onboarding/route";
import { GET as getState } from "@/app/api/state/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-onboarding-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("POST /api/onboarding", () => {
  it("returns 400 for malformed JSON", async () => {
    const response = await postOnboarding(
      new Request("http://localhost/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{bad",
      }),
    );
    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: string };
    expect(body.error).toBe("Invalid JSON body");
  });

  it("saves goal, level, and dailyTargetSets", async () => {
    const response = await postOnboarding(
      new Request("http://localhost/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: "handstand",
          level: "intermediate",
          preferredLanguage: "hi-IN",
          dailyTargetSets: 5,
          onboardingCompleted: true,
        }),
      }),
    );
    expect(response.status).toBe(200);
    const saved = (await response.json()) as {
      profile: {
        goal: string;
        level: string;
        preferredLanguage: string;
        dailyTargetSets: number;
        onboardingCompleted: boolean;
      };
    };
    expect(saved.profile.goal).toBe("handstand");
    expect(saved.profile.level).toBe("intermediate");
    expect(saved.profile.preferredLanguage).toBe("hi-IN");
    expect(saved.profile.dailyTargetSets).toBe(5);
    expect(saved.profile.onboardingCompleted).toBe(true);
  });

  it("updates a previously saved plan without resetting omitted fields", async () => {
    await postOnboarding(
      new Request("http://localhost/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: "first_pullup",
          level: "beginner",
          dailyTargetSets: 3,
          onboardingCompleted: true,
        }),
      }),
    );
    const updated = await postOnboarding(
      new Request("http://localhost/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: "muscle_up",
          dailyTargetSets: 6,
          onboardingCompleted: true,
        }),
      }),
    );
    const state = (await updated.json()) as {
      profile: { goal: string; level: string; dailyTargetSets: number };
    };
    expect(state.profile.goal).toBe("muscle_up");
    expect(state.profile.level).toBe("beginner");
    expect(state.profile.dailyTargetSets).toBe(6);

    const hydrated = await getState(new Request("http://localhost/api/state"));
    const snapshot = (await hydrated.json()) as {
      profile: { goal: string; dailyTargetSets: number };
    };
    expect(snapshot.profile.goal).toBe("muscle_up");
    expect(snapshot.profile.dailyTargetSets).toBe(6);
  });
});

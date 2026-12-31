import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/profile/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-profile-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("/api/profile", () => {
  it("returns defaults on GET", async () => {
    const response = await GET(new Request("http://localhost/api/profile"));
    expect(response.status).toBe(200);
    const data = (await response.json()) as {
      profile: {
        goal: string;
        coachPersona: string;
        equipment: string;
        onboardingCompleted: boolean;
        dailyChallengeCompletedDate: string | null;
        sessionMinutes: number;
        primaryFocus: string;
        heightCm: number | null;
        weightKg: number | null;
      };
    };
    expect(data.profile.goal).toBe("first-10-pullups");
    expect(data.profile.sessionMinutes).toBe(30);
    expect(data.profile.primaryFocus).toBe("first_pullup");
    expect(data.profile.coachPersona).toBe("encouraging");
    expect(data.profile.equipment).toBe("none");
    expect(data.profile.onboardingCompleted).toBe(false);
    expect(data.profile.dailyChallengeCompletedDate).toBeNull();
    expect(data.profile.heightCm).toBeNull();
    expect(data.profile.weightKg).toBeNull();
  });

  it("saves optional height and weight", async () => {
    const response = await POST(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ heightCm: 182, weightKg: 84 }),
      }),
    );
    expect(response.status).toBe(200);
    const saved = (await response.json()) as {
      profile: { heightCm: number | null; weightKg: number | null };
    };
    expect(saved.profile.heightCm).toBe(182);
    expect(saved.profile.weightKg).toBe(84);
  });

  it("persists POST updates", async () => {
    const response = await POST(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: "50-pushups",
          coachPersona: "gym_bro",
          equipment: "pullup_bar",
          language: "hi-IN",
          onboardingCompleted: true,
          sessionMinutes: 45,
          primaryFocus: "muscle_up",
          level: "intermediate",
          weeklyDaysTarget: 4,
        }),
      }),
    );
    expect(response.status).toBe(200);
    const saved = (await response.json()) as {
      profile: {
        goal: string;
        coachPersona: string;
        language: string;
        onboardingCompleted: boolean;
        sessionMinutes: number;
        primaryFocus: string;
      };
      state: {
        profile: { goal: string; preferredLanguage: string; level: string; weeklyDaysTarget: number };
      };
    };
    expect(saved.profile.goal).toBe("50-pushups");
    expect(saved.profile.coachPersona).toBe("gym_bro");
    expect(saved.profile.language).toBe("hi-IN");
    expect(saved.profile.onboardingCompleted).toBe(true);
    expect(saved.state.profile.preferredLanguage).toBe("hi-IN");
    expect(saved.state.profile.goal).toBe("daily_consistency");
    expect(saved.profile.sessionMinutes).toBe(45);
    expect(saved.profile.primaryFocus).toBe("muscle_up");
    expect(saved.state.profile.level).toBe("intermediate");
    expect(saved.state.profile.weeklyDaysTarget).toBe(4);

    const hydrated = await GET(new Request("http://localhost/api/profile"));
    const again = (await hydrated.json()) as { profile: { coachPersona: string } };
    expect(again.profile.coachPersona).toBe("gym_bro");
  });

  it("awards recovery XP and rejects invalid soreGroup", async () => {
    const bad = await POST(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "completeRecovery", soreGroup: "invalid" }),
      }),
    );
    expect(bad.status).toBe(400);

    const good = await POST(
      new Request("http://localhost/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "completeRecovery", soreGroup: "upper_back" }),
      }),
    );
    expect(good.status).toBe(200);
    const payload = (await good.json()) as { xpAwarded: number; state: { profile: { currentStreak: number } } };
    expect(payload.xpAwarded).toBe(20);
    expect(payload.state.profile.currentStreak).toBeGreaterThanOrEqual(1);
  });
});
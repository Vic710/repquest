import { afterEach, describe, expect, it, vi } from "vitest";
import {
  fetchAthleteStateOnce,
  resetAthleteStateBootstrapCache,
  seedAthleteStateCache,
} from "@/components/fetchAthleteState";
import { resetClientFetchCacheForTests } from "@/lib/clientFetchCache";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { DEFAULT_PLAYER } from "@/lib/progress";

function minimalSnapshot(overrides: Partial<AthleteSnapshot["userProfile"]> = {}): AthleteSnapshot {
  return {
    player: { ...DEFAULT_PLAYER, xp: 120 },
    profile: {
      userId: "local-athlete",
      displayName: "Athlete",
      goal: "daily_consistency",
      level: "beginner",
      preferredLanguage: "en-IN",
      currentStreak: 1,
      longestStreak: 1,
      streakFreezes: 0,
      onboardingCompleted: true,
      dailyTargetSets: 3,
      weeklyDaysTarget: 3,
      xp: 120,
      completedDays: [],
      skillsUnlocked: [],
      rankTitle: "Rookie",
    },
    userProfile: {
      userId: "local-athlete",
      goal: "50-pushups",
      language: "en-IN",
      coachPersona: "encouraging",
      equipment: "none",
      adaptiveMode: "none",
      onboardingCompleted: true,
      dailyChallengeCompletedDate: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
      ...overrides,
    },
    todaySets: [],
    progressLogs: [],
    recentLogs: [],
    heatmap: [],
    formHistory: [],
    completedDays: [],
  } as unknown as AthleteSnapshot;
}

describe("fetchAthleteStateOnce cache seeding", () => {
  afterEach(() => {
    resetClientFetchCacheForTests();
    resetAthleteStateBootstrapCache();
    vi.unstubAllGlobals();
  });

  it("returns the post-onboarding snapshot after seedAthleteStateCache, not the first stale fetch", async () => {
    const stale = minimalSnapshot({
      goal: "first-10-pullups",
      onboardingCompleted: false,
    });
    stale.player = { ...DEFAULT_PLAYER, xp: 0 };

    const fresh = minimalSnapshot({
      goal: "50-pushups",
      onboardingCompleted: true,
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => stale,
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchAthleteStateOnce();
    expect(first?.userProfile.goal).toBe("first-10-pullups");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    seedAthleteStateCache(fresh);

    const second = await fetchAthleteStateOnce();
    expect(second?.userProfile.goal).toBe("50-pushups");
    expect(second?.userProfile.onboardingCompleted).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
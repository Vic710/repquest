import { describe, expect, it } from "vitest";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  buildShareCardFromSnapshot,
  formatPrStat,
  sanitizeShareText,
} from "@/lib/shareCard";

const baseSnapshot = (): AthleteSnapshot =>
  ({
    profile: {
      userId: "local-athlete",
      displayName: "Dev",
      goal: "first_pullup",
      level: "beginner",
      preferredLanguage: "en-IN",
      dailyTargetSets: 3,
      weeklyDaysTarget: 4,
      xp: 1200,
      rank: "Iron Initiate",
      currentStreak: 5,
      longestStreak: 5,
      streakFreezes: 1,
      onboardingCompleted: true,
      completedPlanDays: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    userProfile: {
      userId: "local-athlete",
      goal: "first-10-pullups",
      coachPersona: "encouraging",
      equipment: "none",
      language: "en-IN",
      onboardingCompleted: true,
      dailyChallengeCompletedDate: null,
      sessionMinutes: 30,
      primaryFocus: "first_pullup",
      adaptiveMode: "none",
      heightCm: null,
      weightKg: null,
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    player: {
      xp: 1200,
      streak: 5,
      lastWorkoutDate: "2026-12-26",
      language: "en-IN",
      loggedSets: [],
      masteredNodeIds: [],
      currentNodeByTrack: {
        pull: "pull-ups",
        push: "push-standard",
        legs: "legs-squat",
        core: "core-plank",
        skills: "skill-lsit",
      },
      streakFreeze: false,
    },
    todaySets: [],
    heatmap: [],
    personalRecords: [],
    formHistory: [],
    skillProgress: {},
    journey: {
      totalSessions: 1,
      voiceLogs: 0,
      formChecks: 0,
      doubtsSolved: 0,
      languagesUsed: [],
    },
    recentLogs: [],
    progressLogs: [
      {
        id: "1-abc",
        userId: "local-athlete",
        exerciseId: "pull-ups",
        exerciseName: "Pull-Ups",
        reps: 10,
        sets: 1,
        holdSeconds: null,
        rpe: null,
        xpEarned: 80,
        source: "manual",
        transcript: "",
        coachCue: "",
        languageCode: "en-IN",
        isNewPr: true,
        verified: true,
        formScore: 91,
        verificationMethod: "video_pose",
        loggedAt: "2026-12-26T10:00:00.000Z",
      },
    ],
    completedDays: [],
  }) as AthleteSnapshot;

describe("shareCard helpers", () => {
  it("sanitizes control characters and clamps length", () => {
    expect(sanitizeShareText("  hello\r\nworld  ")).toBe("hello world");
    expect(sanitizeShareText("a".repeat(200), 50).length).toBeLessThanOrEqual(50);
  });

  it("formats PR stats for holds vs reps", () => {
    expect(formatPrStat(8, 0)).toBe("8 rep PR");
    expect(formatPrStat(0, 45)).toBe("45s hold");
  });

  it("builds a share model with streak, XP, and top PRs", () => {
    const model = buildShareCardFromSnapshot(baseSnapshot());
    expect(model.streak).toBe(5);
    expect(model.totalXp).toBe(1200);
    expect(model.verifiedSetsTotal).toBe(1);
    expect(model.topPrs[0]?.exerciseName).toBe("Pull-Ups");
    expect(model.weekVolumes).toHaveLength(7);
  });

  it("uses workout highlight override when provided", () => {
    const model = buildShareCardFromSnapshot(baseSnapshot(), {
      title: "Session complete",
      detail: "+120 XP · 12 sets",
    });
    expect(model.highlightTitle).toBe("Session complete");
    expect(model.highlightDetail).toContain("120 XP");
  });
});
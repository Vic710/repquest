import { describe, expect, it } from "vitest";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  buildWorkoutExport,
  csvEscape,
  workoutLogsToCsv,
  workoutSnapshotToJson,
} from "@/lib/exportData";

function snapshot(overrides: Partial<AthleteSnapshot> = {}): AthleteSnapshot {
  const recentLogs = overrides.recentLogs ?? [
    {
      id: "log-1",
      userId: "local-athlete",
      exerciseId: "pull-ups",
      exerciseName: "Clean Pull-Ups",
      reps: 8,
      sets: 3,
      holdSeconds: null,
      rpe: 7,
      xpEarned: 80,
      source: "voice",
      transcript: 'Aaj 8 pull ups, last 2 "kipping"',
      coachCue: "Dead hang first.",
      languageCode: "hi-IN",
      isNewPr: true,
      verified: false,
      formScore: null,
      verificationMethod: null,
      loggedAt: "2026-12-26T10:00:00.000Z",
    },
  ];

  return {
    profile: {
      userId: "local-athlete",
      displayName: "Asha",
      goal: "first_pullup",
      level: "beginner",
      preferredLanguage: "hi-IN",
      dailyTargetSets: 3,
      weeklyDaysTarget: 4,
      xp: 1100,
      rank: "Iron Initiate",
      currentStreak: 2,
      longestStreak: 4,
      streakFreezes: 1,
      onboardingCompleted: true,
      completedPlanDays: [1, 2],
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-26T00:00:00.000Z",
    },
    userProfile: {
      userId: "local-athlete",
      goal: "first-10-pullups",
      coachPersona: "encouraging",
      equipment: "none",
      language: "hi-IN",
      onboardingCompleted: true,
      dailyChallengeCompletedDate: null,
      sessionMinutes: 30,
      primaryFocus: "first_pullup",
      adaptiveMode: "none",
      heightCm: null,
      weightKg: null,
      updatedAt: "2026-12-26T00:00:00.000Z",
    },
    player: {
      xp: 1100,
      streak: 2,
      lastWorkoutDate: "2026-12-26",
      language: "hi-IN",
      loggedSets: [],
      masteredNodeIds: [],
      currentNodeByTrack: {
        pull: "pull-ups",
        push: "push-standard",
        legs: "legs-squat",
        core: "core-plank",
        skills: "skill-lsit",
      },
      streakFreeze: true,
    },
    todaySets: [],
    heatmap: [{ date: "2026-12-26", sets: 3, xp: 80 }],
    personalRecords: [
      {
        exerciseName: "Clean Pull-Ups",
        bestReps: 8,
        bestHoldSeconds: 0,
        bestXp: 80,
      },
    ],
    formHistory: [
      {
        id: "form-1",
        userId: "local-athlete",
        exerciseName: "Clean Pull-Ups",
        formScore: 91,
        repsDetected: 6,
        phase: "TOP",
        telemetryJson: "{}",
        sarvamCritique: "Lock the elbows.",
        createdAt: "2026-12-26T10:00:00.000Z",
      },
    ],
    skillProgress: {},
    journey: {
      totalSessions: 2,
      voiceLogs: 1,
      formChecks: 1,
      doubtsSolved: 0,
      languagesUsed: ["hi-IN"],
    },
    recentLogs,
    progressLogs: overrides.progressLogs ?? recentLogs,
    completedDays: [1, 2],
    ...overrides,
  };
}

describe("workout data export", () => {
  it("escapes CSV values that contain commas, quotes, or newlines", () => {
    expect(csvEscape("plain")).toBe("plain");
    expect(csvEscape('last 2 "kipping"')).toBe('"last 2 ""kipping"""');
    expect(csvEscape("pull, ups")).toBe('"pull, ups"');
    expect(csvEscape(null)).toBe("");
  });

  it("neutralizes CSV formula injection in exported logs", () => {
    const data = snapshot({
      recentLogs: [
        {
          id: "1",
          userId: "local-athlete",
          exerciseId: "push-standard",
          exerciseName: "Push-Ups",
          reps: 10,
          sets: 1,
          holdSeconds: null,
          rpe: null,
          xpEarned: 25,
          source: "manual",
          transcript: "=CMD|'/c calc'",
          coachCue: "+extra",
          languageCode: "en-IN",
          isNewPr: false,
          verified: false,
          formScore: null,
          verificationMethod: null,
          loggedAt: "2026-12-26T00:00:00.000Z",
        },
      ],
    });
    const csv = workoutLogsToCsv(data);
    expect(csv).toContain("'=CMD");
    expect(csv).toContain("'+extra");
  });

  it("serializes the full profile snapshot as JSON", () => {
    const payload = buildWorkoutExport(snapshot(), "2026-12-26T12:00:00.000Z");
    expect(payload.profile.displayName).toBe("Asha");
    expect(payload.logs).toHaveLength(1);
    expect(payload.formChecks[0]?.formScore).toBe(91);
    expect(payload.personalRecords[0]?.bestReps).toBe(8);

    const json = workoutSnapshotToJson(snapshot());
    const parsed = JSON.parse(json) as { profile: { preferredLanguage: string }; logs: unknown[] };
    expect(parsed.profile.preferredLanguage).toBe("hi-IN");
    expect(parsed.logs).toHaveLength(1);
  });

  it("writes a CSV header and escaped workout rows", () => {
    const csv = workoutLogsToCsv(snapshot());
    const [header, row] = csv.split("\n");
    expect(header).toContain("exerciseName");
    expect(header).toContain("loggedAt");
    expect(row).toContain("Clean Pull-Ups");
    expect(row).toContain('"Aaj 8 pull ups, last 2 ""kipping"""');
  });

  it("still exports a header when the athlete has no logs", () => {
    const csv = workoutLogsToCsv(snapshot({ recentLogs: [] }));
    expect(csv.split("\n")).toHaveLength(1);
    expect(csv.startsWith("id,loggedAt,exerciseName")).toBe(true);
  });
});

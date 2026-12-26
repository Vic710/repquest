import { describe, expect, it } from "vitest";
import {
  buildDeterministicWeeklyBrief,
  buildWeeklyBriefCoachPrompt,
  computeWeeklyRecap,
  formatVolumeLabel,
  isValidWeeklyBriefField,
  parseCoachBriefAnswer,
  pillarForLog,
  weeklyBriefFromJsonFields,
} from "@/lib/weeklyRecap";

const now = new Date("2026-12-26T18:00:00.000Z");

describe("weeklyRecap", () => {
  it("returns zeros and null leaders for empty logs", () => {
    const recap = computeWeeklyRecap([], now);
    expect(recap.totalSets).toBe(0);
    expect(recap.activeDays).toBe(0);
    expect(recap.strongestPillar).toBeNull();
    expect(recap.neglectedPillar).toBeNull();
    const brief = buildDeterministicWeeklyBrief(recap);
    expect(brief.win).toContain("clean slate");
  });

  it("aggregates reps, holds, verified sets, and active days", () => {
    const recap = computeWeeklyRecap(
      [
        {
          loggedAt: "2026-12-26T10:00:00.000Z",
          exerciseId: "push-standard",
          exerciseName: "Push-Ups",
          reps: 10,
          sets: 2,
          holdSeconds: null,
          verified: true,
          isNewPr: true,
        },
        {
          loggedAt: "2026-12-25T10:00:00.000Z",
          exerciseId: "core-plank",
          exerciseName: "Plank",
          reps: 0,
          sets: 1,
          holdSeconds: 45,
        },
      ],
      now,
    );
    expect(recap.totalSets).toBe(3);
    expect(recap.totalReps).toBe(20);
    expect(recap.totalHoldSec).toBe(45);
    expect(recap.verifiedSets).toBe(2);
    expect(recap.activeDays).toBe(2);
    expect(recap.topPrLabel).toBe("10 reps Push-Ups");
    expect(formatVolumeLabel(recap)).toBe("20 reps · 45s");
  });

  it("detects strongest and neglected pillars", () => {
    const recap = computeWeeklyRecap(
      [
        {
          loggedAt: "2026-12-26T10:00:00.000Z",
          exerciseId: "push-standard",
          exerciseName: "Push-Ups",
          reps: 8,
          sets: 3,
          holdSeconds: null,
        },
        {
          loggedAt: "2026-12-26T11:00:00.000Z",
          exerciseId: "pull-ups",
          exerciseName: "Pull-Ups",
          reps: 5,
          sets: 1,
          holdSeconds: null,
        },
      ],
      now,
    );
    expect(recap.strongestPillar).toBe("push");
    expect(recap.neglectedPillar).toBe("legs");
    expect(pillarForLog({ exerciseId: "pull-ups", exerciseName: "Pull-Ups", loggedAt: "", reps: 1, sets: 1, holdSeconds: null })).toBe("pull");
    expect(
      pillarForLog({
        exerciseId: "pull-dead-hang",
        exerciseName: "Dead Hang",
        loggedAt: "",
        reps: 0,
        sets: 1,
        holdSeconds: 30,
      }),
    ).toBe("pull");
    expect(
      pillarForLog({
        exerciseId: "web-dead-hang",
        exerciseName: "Dead Hang",
        loggedAt: "",
        reps: 0,
        sets: 1,
        holdSeconds: 20,
      }),
    ).toBe("pull");
  });

  it("builds deterministic fallback copy from real numbers", () => {
    const recap = computeWeeklyRecap(
      [
        {
          loggedAt: "2026-12-26T10:00:00.000Z",
          exerciseId: "push-standard",
          exerciseName: "Push-Ups",
          reps: 12,
          sets: 1,
          holdSeconds: null,
          isNewPr: true,
        },
      ],
      now,
    );
    const brief = buildDeterministicWeeklyBrief(recap);
    expect(brief.win).toContain("12 reps Push-Ups");
    expect(brief.balance.length).toBeGreaterThan(10);
    expect(brief.nextFocus.toLowerCase()).toContain("next week");
  });

  it("keeps the Sarvam coach prompt under the API character limit", () => {
    const recap = computeWeeklyRecap(
      [
        {
          loggedAt: "2026-12-26T10:00:00.000Z",
          exerciseId: "push-standard",
          exerciseName:
            "Extremely Long Named Pseudo Planche Push-Up Regression Drill For Testing",
          reps: 9999,
          sets: 99,
          holdSeconds: null,
          isNewPr: true,
        },
        {
          loggedAt: "2026-12-25T10:00:00.000Z",
          exerciseId: "pull-ups",
          exerciseName: "Weighted Pull-Up",
          reps: 8888,
          sets: 88,
          holdSeconds: null,
        },
      ],
      now,
    );
    recap.totalReps = 999_999;
    recap.totalSets = 9_999;
    recap.totalHoldSec = 99_999;
    recap.verifiedSets = 1_234;
    recap.topPrLabel = "9999 reps Extremely Long Named Pseudo Planche Push-Up Regression Drill";

    for (const lang of ["en-IN", "hi-IN", "ta-IN"] as const) {
      const prompt = buildWeeklyBriefCoachPrompt(recap, lang);
      expect(prompt.length).toBeLessThanOrEqual(450);
      expect(prompt).not.toMatch(/\bPu\d|\bPl\d|\bSk\d|\bLe\d|\bCo\d/);
      expect(prompt).toMatch(/Push \d+, Pull \d+, Legs \d+, Core \d+, Skills \d+/);
      expect(prompt).toMatch(/sets 9999/i);
    }
  });

  it("splits single-line labeled coach replies without field bleed", () => {
    const parsed = parseCoachBriefAnswer(
      "Win: Hit 12 reps on push-ups. Balance: Push and pull each had one set. Next focus: Open with legs work.",
    );
    expect(parsed).toEqual({
      win: "Hit 12 reps on push-ups.",
      balance: "Push and pull each had one set.",
      nextFocus: "Open with legs work.",
    });
    expect(parsed?.win).not.toMatch(/Balance:/i);
    expect(parsed?.balance).not.toMatch(/Next focus:/i);
  });

  it("rejects placeholder and stub weekly brief fields", () => {
    expect(isValidWeeklyBriefField("...")).toBe(false);
    expect(isValidWeeklyBriefField("…")).toBe(false);
    expect(isValidWeeklyBriefField("TBD")).toBe(false);
    expect(isValidWeeklyBriefField("N/A")).toBe(false);
    expect(isValidWeeklyBriefField("short stub")).toBe(false);
    expect(
      isValidWeeklyBriefField("You logged 12 sets across 4 active days this week."),
    ).toBe(true);

    expect(
      weeklyBriefFromJsonFields({
        win: "...",
        balance: "Push led with 3 sets while legs stayed at zero.",
        nextFocus: "Next week open with one quality legs set before push work.",
      }),
    ).toBeNull();
    expect(
      weeklyBriefFromJsonFields({
        win: "Standout week with a new pull-up rep PR at 8 clean reps.",
        balance: "Push led with 3 sets while legs stayed at zero.",
        nextFocus: "Next week open with one quality legs set before push work.",
      }),
    ).not.toBeNull();
  });

  it("describes tied pillar volume in deterministic balance copy", () => {
    const recap = computeWeeklyRecap(
      [
        {
          loggedAt: "2026-12-26T10:00:00.000Z",
          exerciseId: "push-standard",
          exerciseName: "Push-Ups",
          reps: 8,
          sets: 1,
          holdSeconds: null,
        },
        {
          loggedAt: "2026-12-26T11:00:00.000Z",
          exerciseId: "pull-ups",
          exerciseName: "Pull-Ups",
          reps: 5,
          sets: 1,
          holdSeconds: null,
        },
        {
          loggedAt: "2026-12-26T12:00:00.000Z",
          exerciseId: "core-plank",
          exerciseName: "Plank",
          reps: 0,
          sets: 1,
          holdSeconds: 30,
        },
      ],
      now,
    );
    expect(recap.pillarCounts.push).toBe(1);
    expect(recap.pillarCounts.pull).toBe(1);
    expect(recap.pillarCounts.core).toBe(1);
    const brief = buildDeterministicWeeklyBrief(recap);
    expect(brief.balance).toContain("Balanced across Push, Pull, and Core");
    expect(brief.balance).toContain("1 set each");
    expect(brief.balance).toMatch(/Legs has not had a set yet/i);
  });
});
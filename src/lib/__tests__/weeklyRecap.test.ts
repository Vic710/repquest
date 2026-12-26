import { describe, expect, it } from "vitest";
import {
  buildDeterministicWeeklyBrief,
  buildWeeklyBriefCoachPrompt,
  computeWeeklyRecap,
  formatVolumeLabel,
  pillarForLog,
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

  it("includes stats in the Sarvam coach prompt", () => {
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
      ],
      now,
    );
    const prompt = buildWeeklyBriefCoachPrompt(recap, "en-IN");
    expect(prompt).toContain("Total sets: 1");
    expect(prompt).toContain("Win:");
    expect(prompt).toContain("No emojis");
  });
});
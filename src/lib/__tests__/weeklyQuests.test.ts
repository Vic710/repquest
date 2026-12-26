import { describe, expect, it } from "vitest";
import { LANGUAGE_CODES } from "@/lib/types";
import {
  buildFallbackWeeklyReview,
  buildWeeklyQuestStats,
  buildWeeklyReviewPrompt,
  clampPercent,
  computeWeeklyBossQuests,
  extractReviewText,
  progressPercent,
  type WeeklyQuestInput,
  type WeeklyReviewStats,
} from "@/lib/weeklyQuests";

const BASE: WeeklyQuestInput = {
  setsThisWeek: 4,
  repsThisWeek: 32,
  formChecksThisWeek: 1,
  bestFormScore: 72,
  currentStreak: 1,
  completedPlanDaysCount: 1,
  goal: "first_pullup",
};

function reviewStats(overrides: Partial<WeeklyReviewStats> = {}): WeeklyReviewStats {
  return {
    ...BASE,
    displayName: "Asha",
    rank: "Iron Initiate",
    xp: 980,
    streakFreezes: 1,
    prsThisWeek: 1,
    topPrLabel: "8 Clean Pull-Ups",
    questsCleared: 0,
    ...overrides,
  };
}

describe("weekly boss quests", () => {
  it("returns four typed quest cards with clamped incomplete progress", () => {
    const quests = computeWeeklyBossQuests(BASE);
    expect(quests).toHaveLength(4);
    expect(quests.map((quest) => quest.id)).toEqual([
      "volume-boss",
      "form-master",
      "iron-streak",
      "plan-finisher",
    ]);
    expect(quests[0]).toMatchObject({
      title: "Volume Boss",
      rewardXp: 150,
      badgeEmoji: "🏋️",
      completed: false,
    });
    expect(quests.every((quest) => quest.percent >= 0 && quest.percent <= 100)).toBe(
      true,
    );
    expect(quests.every((quest) => quest.completed === false)).toBe(true);
  });

  it("completes Volume Boss from 15 sets or 100 reps", () => {
    const bySets = computeWeeklyBossQuests({ ...BASE, setsThisWeek: 15, repsThisWeek: 40 });
    const byReps = computeWeeklyBossQuests({ ...BASE, setsThisWeek: 6, repsThisWeek: 100 });
    expect(bySets[0]?.completed).toBe(true);
    expect(bySets[0]?.percent).toBe(100);
    expect(byReps[0]?.completed).toBe(true);
    expect(byReps[0]?.percent).toBe(100);
  });

  it("detects Form Master, Iron Streak, and Plan Finisher completion", () => {
    const quests = computeWeeklyBossQuests({
      ...BASE,
      bestFormScore: 85,
      currentStreak: 3,
      completedPlanDaysCount: 3,
    });
    expect(quests.find((quest) => quest.id === "form-master")?.completed).toBe(true);
    expect(quests.find((quest) => quest.id === "iron-streak")?.completed).toBe(true);
    expect(quests.find((quest) => quest.id === "plan-finisher")?.completed).toBe(true);
    expect(quests.find((quest) => quest.id === "form-master")?.rewardXp).toBe(100);
    expect(quests.find((quest) => quest.id === "iron-streak")?.rewardXp).toBe(120);
    expect(quests.find((quest) => quest.id === "plan-finisher")?.rewardXp).toBe(140);
  });

  it("clamps percentages at 0 and 100", () => {
    expect(clampPercent(-12)).toBe(0);
    expect(clampPercent(140)).toBe(100);
    expect(progressPercent(30, 15)).toBe(100);
    expect(progressPercent(-4, 15)).toBe(0);
    expect(progressPercent(5, 0)).toBe(0);

    const overflow = computeWeeklyBossQuests({
      ...BASE,
      setsThisWeek: 40,
      repsThisWeek: 400,
      bestFormScore: 99,
      currentStreak: 12,
      completedPlanDaysCount: 18,
    });
    expect(overflow.every((quest) => quest.percent === 100 && quest.completed)).toBe(
      true,
    );
  });

  it("aggregates only the current 7-day window from real logs", () => {
    const stats = buildWeeklyQuestStats({
      logs: [
        {
          reps: 8,
          sets: 2,
          holdSeconds: null,
          isNewPr: true,
          exerciseName: "Clean Pull-Ups",
          loggedAt: "2026-12-26T10:00:00.000Z",
        },
        {
          reps: 10,
          sets: 1,
          holdSeconds: null,
          isNewPr: false,
          exerciseName: "Push-Ups",
          loggedAt: "2026-12-10T10:00:00.000Z",
        },
      ],
      formChecks: [
        { formScore: 88, createdAt: "2026-12-25T10:00:00.000Z" },
        { formScore: 99, createdAt: "2026-12-01T10:00:00.000Z" },
      ],
      currentStreak: 3,
      completedPlanDaysCount: 2,
      goal: "first_pullup",
      displayName: "Asha",
      rank: "Iron Initiate",
      xp: 1100,
      streakFreezes: 1,
      today: "2026-12-26",
    });

    expect(stats.setsThisWeek).toBe(2);
    expect(stats.repsThisWeek).toBe(16);
    expect(stats.formChecksThisWeek).toBe(1);
    expect(stats.bestFormScore).toBe(88);
    expect(stats.prsThisWeek).toBe(1);
    expect(stats.topPrLabel).toBe("10 Push-Ups");
    expect(stats.questsCleared).toBe(2);
  });
});

describe("weekly review copy", () => {
  it("builds a grounded Sarvam prompt for every supported language", () => {
    const stats = reviewStats({
      setsThisWeek: 15,
      repsThisWeek: 120,
      currentStreak: 4,
      bestFormScore: 91,
      questsCleared: 3,
    });

    for (const language of LANGUAGE_CODES) {
      const prompt = buildWeeklyReviewPrompt(stats, language);
      expect(prompt).toContain("Sets this week: 15");
      expect(prompt).toContain("Reps this week: 120");
      expect(prompt).toContain("Current streak: 4 days");
      expect(prompt).toContain("Best form score: 91");
      expect(prompt).toContain("Top PR: 8 Clean Pull-Ups");
      expect(prompt).toContain("reviewText");
      expect(prompt.length).toBeGreaterThan(80);
    }

    expect(buildWeeklyReviewPrompt(stats, "hi-IN")).toContain("Devanagari");
    expect(buildWeeklyReviewPrompt(stats, "ta-IN")).toContain("Tamil");
    expect(buildWeeklyReviewPrompt(stats, "en-IN")).toContain("Hinglish");
  });

  it("returns a deterministic offline fallback in each language", () => {
    const stats = reviewStats({
      setsThisWeek: 9,
      repsThisWeek: 70,
      currentStreak: 2,
      bestFormScore: 80,
      questsCleared: 1,
    });

    const english = buildFallbackWeeklyReview(stats, "en-IN");
    expect(english).toContain("Asha");
    expect(english).toContain("9 sets");
    expect(english).toContain("70 reps");
    expect(english).toContain("Streak 2 days");
    expect(buildFallbackWeeklyReview(reviewStats({ currentStreak: 1 }), "en-IN")).toContain(
      "Streak 1 day",
    );
    expect(buildFallbackWeeklyReview(stats, "en-IN")).toBe(english);

    expect(buildFallbackWeeklyReview(stats, "hi-IN")).toContain("सेट");
    expect(buildFallbackWeeklyReview(stats, "mr-IN")).toContain("आठवड्यात");
    expect(buildFallbackWeeklyReview(stats, "ta-IN")).toContain("வாரம்");
    expect(buildFallbackWeeklyReview(stats, "te-IN")).toContain("వారం");
    expect(buildFallbackWeeklyReview(stats, "bn-IN")).toContain("সপ্তাহে");

    for (const language of LANGUAGE_CODES) {
      expect(buildFallbackWeeklyReview(stats, language).length).toBeLessThanOrEqual(380);
    }
  });

  it("extracts reviewText from Sarvam JSON and rejects empty payloads", () => {
    expect(extractReviewText('{"reviewText":"Keep the streak alive."}')).toBe(
      "Keep the streak alive.",
    );
    expect(extractReviewText("Plain spoken review.")).toBe("Plain spoken review.");
    expect(extractReviewText("{")).toBeNull();
    expect(extractReviewText("")).toBeNull();
  });
});

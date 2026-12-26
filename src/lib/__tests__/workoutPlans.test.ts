import { describe, expect, it } from "vitest";
import {
  ATHLETE_LEVELS,
  GOAL_LABELS,
  RESOLUTION_GOALS,
  completedDayLocksSets,
  generateResolutionPlan,
  getDayWorkout,
  getPlanCompletionStats,
  isRecoveryDay,
  prescribedVolume,
  type AthleteLevel,
  type PlanDay,
  type ResolutionGoal,
  type ResolutionPlan,
} from "@/lib/workoutPlans";

const COMBOS: Array<[ResolutionGoal, AthleteLevel]> = RESOLUTION_GOALS.flatMap((goal) =>
  ATHLETE_LEVELS.map((level) => [goal, level] as [ResolutionGoal, AthleteLevel]),
);

function trainingDays(plan: ResolutionPlan): PlanDay[] {
  return plan.days.filter((day) => day.kind === "training");
}

function averageVolume(days: PlanDay[]): number {
  if (days.length === 0) return 0;
  return days.reduce((sum, day) => sum + prescribedVolume(day), 0) / days.length;
}

function assertValidDay(day: PlanDay, expectedDay: number) {
  expect(day.dayNumber).toBe(expectedDay);
  expect(day.focusTitle.length).toBeGreaterThan(0);
  expect(day.estimatedMinutes).toBeGreaterThan(0);
  expect(day.warmupCue.length).toBeGreaterThan(0);
  expect(day.exercises.length).toBeGreaterThanOrEqual(3);
  expect(day.exercises.length).toBeLessThanOrEqual(4);

  for (const exercise of day.exercises) {
    expect(exercise.exerciseId.length).toBeGreaterThan(0);
    expect(exercise.name.length).toBeGreaterThan(0);
    expect(exercise.sets).toBeGreaterThanOrEqual(2);
    expect(exercise.restSeconds).toBeGreaterThan(0);
    expect(exercise.formCue.length).toBeGreaterThan(0);
    const hasReps = typeof exercise.targetReps === "number" && exercise.targetReps > 0;
    const hasHold = typeof exercise.targetHoldSeconds === "number" && exercise.targetHoldSeconds > 0;
    expect(hasReps || hasHold).toBe(true);
    expect(hasReps && hasHold).toBe(false);
  }
}

describe("generateResolutionPlan", () => {
  it("covers all 12 goal × level combinations", () => {
    expect(COMBOS).toHaveLength(12);
  });

  it.each(COMBOS)("builds a valid 30-day plan for %s / %s", (goal, level) => {
    const plan = generateResolutionPlan(goal, level);

    expect(plan.goal).toBe(goal);
    expect(plan.level).toBe(level);
    expect(plan.goalLabel).toBe(GOAL_LABELS[goal]);
    expect(plan.title).toContain(GOAL_LABELS[goal]);
    expect(plan.days).toHaveLength(30);
    expect(plan.days.map((day) => day.dayNumber)).toEqual(
      Array.from({ length: 30 }, (_, index) => index + 1),
    );

    const recovery = plan.days.filter((day) => day.kind === "recovery");
    const training = trainingDays(plan);
    expect(recovery.length).toBeGreaterThanOrEqual(6);
    expect(training.length).toBeGreaterThanOrEqual(20);
    expect(recovery.length + training.length).toBe(30);

    for (const day of plan.days) {
      assertValidDay(day, day.dayNumber);
      expect(day.kind).toBe(isRecoveryDay(day.dayNumber) ? "recovery" : "training");
    }

    for (const day of recovery) {
      expect(day.focusTitle.toLowerCase()).toMatch(/recovery|mobility/);
      expect(day.estimatedMinutes).toBeLessThanOrEqual(28);
    }
  });

  it.each(COMBOS)("applies progressive overload across weeks for %s / %s", (goal, level) => {
    const plan = generateResolutionPlan(goal, level);
    const week1 = trainingDays(plan).filter((day) => day.dayNumber <= 7);
    const week4 = trainingDays(plan).filter((day) => day.dayNumber >= 22);
    expect(week1.length).toBeGreaterThan(0);
    expect(week4.length).toBeGreaterThan(0);
    expect(averageVolume(week4)).toBeGreaterThan(averageVolume(week1));
  });

  it.each(RESOLUTION_GOALS)("scales volume up from beginner to advanced for %s", (goal) => {
    const beginner = generateResolutionPlan(goal, "beginner");
    const intermediate = generateResolutionPlan(goal, "intermediate");
    const advanced = generateResolutionPlan(goal, "advanced");

    const beginnerVolume = averageVolume(trainingDays(beginner));
    const intermediateVolume = averageVolume(trainingDays(intermediate));
    const advancedVolume = averageVolume(trainingDays(advanced));

    expect(intermediateVolume).toBeGreaterThan(beginnerVolume);
    expect(advancedVolume).toBeGreaterThan(intermediateVolume);
  });

  it("keeps recovery-day volume below nearby training days", () => {
    const plan = generateResolutionPlan("first_pullup", "intermediate");
    const recovery = getDayWorkout(plan, 4);
    const training = getDayWorkout(plan, 3);
    expect(recovery?.kind).toBe("recovery");
    expect(training?.kind).toBe("training");
    expect(prescribedVolume(recovery!)).toBeLessThan(prescribedVolume(training!));
    expect(recovery!.estimatedMinutes).toBeLessThan(training!.estimatedMinutes);
  });

  it("matches day-1 dead-hang warmup copy to 15s working holds for beginner pull-up plan", () => {
    const day = getDayWorkout(generateResolutionPlan("first_pullup", "beginner"), 1)!;
    expect(day.warmupCue.toLowerCase()).toContain("10s");
    const hang = day.exercises.find((exercise) => exercise.exerciseId === "pull-dead-hang");
    expect(hang?.targetHoldSeconds).toBe(15);
  });

  it("uses goal-specific skill work on training days", () => {
    const pull = generateResolutionPlan("first_pullup", "beginner");
    const muscle = generateResolutionPlan("muscle_up", "advanced");
    const handstand = generateResolutionPlan("handstand", "intermediate");
    const habit = generateResolutionPlan("daily_consistency", "beginner");

    const pullIds = trainingDays(pull).flatMap((day) => day.exercises.map((exercise) => exercise.exerciseId));
    const muscleIds = trainingDays(muscle).flatMap((day) => day.exercises.map((exercise) => exercise.exerciseId));
    const hsIds = trainingDays(handstand).flatMap((day) => day.exercises.map((exercise) => exercise.exerciseId));
    const habitIds = trainingDays(habit).flatMap((day) => day.exercises.map((exercise) => exercise.exerciseId));

    expect(pullIds.some((id) => id.startsWith("pull-"))).toBe(true);
    expect(muscleIds).toContain("skills-muscle-up");
    expect(hsIds.some((id) => id.includes("hs") || id.includes("handstand") || id === "skills-wall-hs")).toBe(
      true,
    );
    expect(habitIds).toContain("legs-squat");
  });
});

describe("getDayWorkout", () => {
  const plan = generateResolutionPlan("handstand", "beginner");

  it("returns the matching day for 1 and 30", () => {
    expect(getDayWorkout(plan, 1)?.dayNumber).toBe(1);
    expect(getDayWorkout(plan, 30)?.dayNumber).toBe(30);
    expect(getDayWorkout(plan, 4)?.kind).toBe("recovery");
  });

  it("returns null for out-of-range and non-integer days", () => {
    expect(getDayWorkout(plan, 0)).toBeNull();
    expect(getDayWorkout(plan, 31)).toBeNull();
    expect(getDayWorkout(plan, -3)).toBeNull();
    expect(getDayWorkout(plan, 1.5)).toBeNull();
    expect(getDayWorkout(plan, Number.NaN)).toBeNull();
  });

  it("returns null when the plan is missing that day", () => {
    const broken: ResolutionPlan = { ...plan, days: plan.days.filter((day) => day.dayNumber !== 12) };
    expect(getDayWorkout(broken, 12)).toBeNull();
    expect(getDayWorkout(broken, 11)?.dayNumber).toBe(11);
  });
});

describe("getPlanCompletionStats", () => {
  const plan = generateResolutionPlan("daily_consistency", "intermediate");

  it("handles an empty completion list", () => {
    const stats = getPlanCompletionStats(plan, []);
    expect(stats.completedCount).toBe(0);
    expect(stats.remainingCount).toBe(30);
    expect(stats.completionPercent).toBe(0);
    expect(stats.currentStreak).toBe(0);
    expect(stats.longestStreak).toBe(0);
    expect(stats.nextIncompleteDay).toBe(1);
    expect(stats.trainingDaysCompleted).toBe(0);
    expect(stats.recoveryDaysCompleted).toBe(0);
  });

  it("ignores duplicates and out-of-range values", () => {
    const stats = getPlanCompletionStats(plan, [1, 1, 2, 0, 31, -4, 2.2, Number.NaN, 3]);
    expect(stats.completedDays).toEqual([1, 2, 3]);
    expect(completedDayLocksSets(stats.completedDays, 1, false)).toBe(true);
    expect(completedDayLocksSets(stats.completedDays, 1, true)).toBe(false);
    expect(completedDayLocksSets(stats.completedDays, 4, false)).toBe(false);
    expect(stats.completedCount).toBe(3);
    expect(stats.currentStreak).toBe(3);
    expect(stats.longestStreak).toBe(3);
    expect(stats.nextIncompleteDay).toBe(4);
  });

  it("computes streaks across gaps and mixed recovery days", () => {
    const stats = getPlanCompletionStats(plan, [1, 2, 3, 4, 8, 9, 10]);
    expect(stats.completedCount).toBe(7);
    expect(stats.longestStreak).toBe(4);
    expect(stats.currentStreak).toBe(3);
    expect(stats.nextIncompleteDay).toBe(5);
    expect(stats.recoveryDaysCompleted).toBe(1);
    expect(stats.trainingDaysCompleted).toBe(6);
    expect(stats.completionPercent).toBe(23);
  });

  it("reports a finished plan", () => {
    const allDays = Array.from({ length: 30 }, (_, index) => index + 1);
    const stats = getPlanCompletionStats(plan, allDays);
    expect(stats.completedCount).toBe(30);
    expect(stats.remainingCount).toBe(0);
    expect(stats.completionPercent).toBe(100);
    expect(stats.nextIncompleteDay).toBeNull();
    expect(stats.currentStreak).toBe(30);
    expect(stats.longestStreak).toBe(30);
    expect(stats.trainingDaysCompleted + stats.recoveryDaysCompleted).toBe(30);
  });

  it("does not treat a later isolated day as a long current streak", () => {
    const stats = getPlanCompletionStats(plan, [1, 2, 30]);
    expect(stats.currentStreak).toBe(1);
    expect(stats.longestStreak).toBe(2);
    expect(stats.nextIncompleteDay).toBe(3);
  });
});

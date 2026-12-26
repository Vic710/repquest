import { describe, expect, it } from "vitest";
import {
  fallbackWorkout,
  guardWorkoutForLevel,
  isAdvancedSkillName,
  normalizeWorkoutPlan,
} from "@/lib/workoutBuilder";

describe("workout builder level gating", () => {
  it("flags advanced skill names", () => {
    expect(isAdvancedSkillName("One-Arm Pull-Up")).toBe(true);
    expect(isAdvancedSkillName("Muscle-Up")).toBe(true);
    expect(isAdvancedSkillName("Scapular Pull-Ups")).toBe(false);
  });

  it("never returns one-arm pull-up or muscle-up for beginner pull sessions", () => {
    const plan = fallbackWorkout({
      equipment: "pullup-bar",
      durationMin: 20,
      focus: "pull",
      level: "beginner",
    });
    for (const exercise of plan.exercises) {
      expect(exercise.name).not.toMatch(/one-arm pull/i);
      expect(exercise.name).not.toMatch(/muscle[- ]up/i);
    }
  });

  it("replaces advanced prescriptions in post-generation guardrails", () => {
    const fallback = fallbackWorkout({
      equipment: "pullup-bar",
      durationMin: 20,
      focus: "pull",
      level: "beginner",
    });
    const sanitized = normalizeWorkoutPlan(
      {
        title: "Bad plan",
        exercises: [
          {
            name: "One-Arm Pull-Up",
            sets: 3,
            repsOrSeconds: "10",
            restSec: 60,
            cue: "Do not do this as a beginner.",
          },
        ],
      },
      fallback,
      "test",
      { level: "beginner", focus: "pull", equipment: "pullup-bar" },
    );
    expect(sanitized.exercises[0]?.name).not.toMatch(/one-arm pull/i);
    expect(guardWorkoutForLevel(sanitized, {
      level: "beginner",
      focus: "pull",
      equipment: "pullup-bar",
    }).exercises.every((exercise) => !/muscle[- ]up/i.test(exercise.name))).toBe(
      true,
    );
  });
});
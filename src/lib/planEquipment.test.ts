import { describe, expect, it } from "vitest";
import { applyEquipmentToPlanDay } from "@/lib/planEquipment";
import { generateResolutionPlan, getDayWorkout } from "@/lib/workoutPlans";

describe("applyEquipmentToPlanDay", () => {
  it("swaps bar exercises on day 1 for no-equipment pull goals", () => {
    const plan = generateResolutionPlan("first_pullup", "beginner");
    const day = getDayWorkout(plan, 1)!;
    const swapped = applyEquipmentToPlanDay(day, "first_pullup", "none");
    const names = swapped.exercises.map((exercise) => exercise.name);
    expect(names).not.toContain("Active Dead Hang");
    expect(names).not.toContain("Band-Assisted Pull-Ups");
    expect(names.some((name) => name.includes("Towel") || name.includes("Row"))).toBe(true);
    expect(names.some((name) => name.includes("Hollow") || name.includes("Y-T-W"))).toBe(true);
  });

  it("leaves exercises unchanged when equipment includes a bar", () => {
    const plan = generateResolutionPlan("first_pullup", "beginner");
    const day = getDayWorkout(plan, 1)!;
    const swapped = applyEquipmentToPlanDay(day, "first_pullup", "pullup_bar");
    expect(swapped.exercises[0]?.name).toBe(day.exercises[0]?.name);
  });
});
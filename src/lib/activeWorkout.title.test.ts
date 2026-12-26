import { describe, expect, it } from "vitest";
import { formatActiveWorkoutTitle } from "@/lib/activeWorkout";

describe("formatActiveWorkoutTitle", () => {
  it("deduplicates Day labels in guided plan session titles", () => {
    expect(formatActiveWorkoutTitle("Day 1 · Hang Strength & Scap Control · Day 1")).toBe(
      "Day 1 · Hang Strength & Scap Control",
    );
  });

  it("leaves custom titles unchanged", () => {
    expect(formatActiveWorkoutTitle("AI Builder · Full Body")).toBe("AI Builder · Full Body");
  });
});
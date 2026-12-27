import { describe, expect, it } from "vitest";
import {
  ADAPTIVE_MODES,
  adaptPlanExercises,
  adaptiveCoachingPrompt,
  isAdaptiveMode,
} from "@/lib/adaptive";
import type { PrescribedExercise } from "@/lib/workoutPlans";

function ex(
  exerciseId: string,
  name: string,
  overrides?: Partial<PrescribedExercise>,
): PrescribedExercise {
  return {
    exerciseId,
    name,
    sets: 3,
    targetReps: 8,
    restSeconds: 60,
    formCue: "Test cue",
    ...overrides,
  };
}

describe("adaptive", () => {
  it("exposes all adaptive modes", () => {
    expect(ADAPTIVE_MODES).toContain("none");
    expect(ADAPTIVE_MODES).toContain("wheelchair-seated");
    expect(isAdaptiveMode("wrist-friendly")).toBe(true);
    expect(isAdaptiveMode("invalid")).toBe(false);
  });

  it("leaves exercises unchanged in standard mode", () => {
    const list = [ex("push-standard", "Push-Ups")];
    expect(adaptPlanExercises(list, "none")).toEqual(list);
  });

  it("swaps floor push-ups for wheelchair-seated mode", () => {
    const [adapted] = adaptPlanExercises([ex("push-standard", "Push-Ups")], "wheelchair-seated");
    expect(adapted?.adapted).toBe(true);
    expect(adapted?.name).toMatch(/Chair|Counter/i);
  });

  it("swaps leg loading for lower-limb mode", () => {
    const [adapted] = adaptPlanExercises([ex("legs-squat", "Air Squats")], "lower-limb");
    expect(adapted?.adapted).toBe(true);
    expect(adapted?.exerciseId).toContain("adapt-");
  });

  it("swaps floor push and plank for wrist-friendly mode", () => {
    const push = adaptPlanExercises([ex("push-standard", "Push-Ups")], "wrist-friendly")[0];
    const plank = adaptPlanExercises(
      [ex("core-plank", "Plank", { targetHoldSeconds: 30 })],
      "wrist-friendly",
    )[0];
    expect(push?.name).toMatch(/Wall/i);
    expect(plank?.name).toMatch(/Forearm/i);
  });

  it("swaps hangs for upper-limb mode", () => {
    const [adapted] = adaptPlanExercises([ex("pull-ups", "Pull-Ups")], "upper-limb");
    expect(adapted?.adapted).toBe(true);
    expect(adapted?.name).toMatch(/Sit-to-Stand|Supported/i);
  });

  it("removes plyometrics for joint-safe mode", () => {
    const [adapted] = adaptPlanExercises([ex("legs-jump-squat", "Jump Squats")], "joint-safe");
    expect(adapted?.adapted).toBe(true);
  });

  it("injects coaching safety text for each non-none mode", () => {
    for (const mode of ADAPTIVE_MODES) {
      if (mode === "none") {
        expect(adaptiveCoachingPrompt(mode)).toBe("");
        continue;
      }
      const prompt = adaptiveCoachingPrompt(mode);
      expect(prompt).toContain("Accessibility mode active");
      expect(prompt.length).toBeGreaterThan(40);
    }
  });
});
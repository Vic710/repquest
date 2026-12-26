import { describe, expect, it } from "vitest";
import { DEMO_POSES, FORM_MOVEMENTS, analyzeForm, angleAt } from "@/lib/pose";

function reportFor(id: string) {
  const pose = DEMO_POSES.find((item) => item.id === id)!;
  return analyzeForm(pose.landmarks, pose.exercise);
}

describe("pose analysis", () => {
  it("measures a right angle", () => {
    expect(angleAt({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })).toBe(90);
  });

  it("covers all 6 core form-check movements", () => {
    expect(FORM_MOVEMENTS.map((item) => item.id)).toEqual([
      "push-up",
      "squat",
      "pull-up",
      "plank",
      "dip",
      "pike-push-up",
    ]);
    for (const movement of FORM_MOVEMENTS) {
      expect(DEMO_POSES.some((pose) => pose.movement === movement.id)).toBe(true);
    }
  });

  it("flags the pull-up half-rep demo", () => {
    expect(reportFor("pull-half").faults.join(" ")).toMatch(/chin|incomplete pull/i);
  });

  it("accepts a clean pull-up lockout", () => {
    expect(reportFor("pull-clean").faults.join(" ")).toMatch(/No major fault/i);
  });

  it("flags hip sag on the push-up demo", () => {
    expect(reportFor("push-sag").faults.join(" ")).toMatch(/sag/i);
  });

  it("accepts a clean push-up body line", () => {
    expect(reportFor("push-clean").faults.join(" ")).toMatch(/No major fault/i);
  });

  it("flags a shallow squat and accepts full depth", () => {
    expect(reportFor("squat-shallow").faults.join(" ")).toMatch(/depth/i);
    expect(reportFor("squat-clean").faults.join(" ")).toMatch(/No major fault/i);
  });

  it("flags plank hip sag and hip pike", () => {
    expect(reportFor("plank-sag").faults.join(" ")).toMatch(/sag/i);
    expect(reportFor("plank-pike").faults.join(" ")).toMatch(/pike/i);
    expect(reportFor("plank-clean").faults.join(" ")).toMatch(/No major fault/i);
  });

  it("flags a shallow dip and accepts shoulder-depth dips", () => {
    expect(reportFor("dip-shallow").faults.join(" ")).toMatch(/shoulder depth|shallow dip/i);
    expect(reportFor("dip-clean").faults.join(" ")).toMatch(/No major fault/i);
  });

  it("flags a flat pike push-up and accepts a closed hip pike", () => {
    expect(reportFor("pike-flat").faults.join(" ")).toMatch(/pike|push-up/i);
    expect(reportFor("pike-clean").faults.join(" ")).toMatch(/No major fault/i);
    expect(reportFor("pike-clean").angles.hip).toBeLessThan(125);
  });
});

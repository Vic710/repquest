import { describe, expect, it } from "vitest";
import { DEMO_POSES, analyzeForm, angleAt } from "@/lib/pose";

describe("pose analysis", () => {
  it("measures a right angle", () => {
    expect(angleAt({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1 })).toBe(90);
  });

  it("flags the pull-up half-rep demo", () => {
    const pose = DEMO_POSES.find((item) => item.id === "pull-half")!;
    const report = analyzeForm(pose.landmarks, pose.exercise);
    expect(report.faults.join(" ")).toMatch(/half-rep|lockout/i);
  });

  it("flags hip sag on the push-up demo", () => {
    const pose = DEMO_POSES.find((item) => item.id === "push-sag")!;
    const report = analyzeForm(pose.landmarks, pose.exercise);
    expect(report.faults.join(" ")).toMatch(/sag/i);
  });
});

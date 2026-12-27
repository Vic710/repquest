import { describe, expect, it } from "vitest";
import { has3DModelForMove } from "@/lib/tutorialMoves";

/** Mirrors Exercise3DViewer: 3D Angle Preview tab only when a bundled GLB exists. */
export function show3DAnglePreviewTab(move: Parameters<typeof has3DModelForMove>[0]): boolean {
  return has3DModelForMove(move);
}

describe("Form Guide 3D tab visibility", () => {
  it("hides 3D Angle Preview for pull-ups and other uncovered moves", () => {
    expect(show3DAnglePreviewTab("pull-up")).toBe(false);
    expect(show3DAnglePreviewTab("dip")).toBe(false);
    expect(show3DAnglePreviewTab("l-sit")).toBe(false);
    expect(show3DAnglePreviewTab("handstand")).toBe(false);
    expect(show3DAnglePreviewTab("pike-push-up")).toBe(false);
  });

  it("shows 3D Angle Preview for bundled OpenGym moves", () => {
    expect(show3DAnglePreviewTab("push-up")).toBe(true);
    expect(show3DAnglePreviewTab("squat")).toBe(true);
    expect(show3DAnglePreviewTab("plank")).toBe(true);
    expect(show3DAnglePreviewTab("pistol")).toBe(true);
  });
});
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.join(process.cwd(), "src");

function readSrc(relative: string): string {
  return readFileSync(path.join(root, relative), "utf8");
}

describe("haptics policy", () => {
  it("does not vibrate on global UI pointer downs", () => {
    const tactile = readSrc("components/TactileFeedback.tsx");
    expect(tactile).not.toContain("triggerHaptic");
  });

  it("keeps milestone haptics in workout celebration and logging flows", () => {
    expect(readSrc("components/CelebrationToast.tsx")).toContain('triggerHaptic("pr")');
    expect(readSrc("components/GuidedWorkoutMode.tsx")).toContain('triggerHaptic("log")');
    expect(readSrc("components/LiveWorkoutSession.tsx")).toContain('triggerHaptic("tick")');
  });

  it("removes browsing haptics from excuse destroyer UI", () => {
    const sheet = readSrc("components/ExcuseDestroyerSheet.tsx");
    expect(sheet).not.toContain("triggerHaptic");
  });

  it("does not buzz on boss fight no-rep feedback", () => {
    const boss = readSrc("components/BossFight.tsx");
    expect(boss).toContain('if (kind !== "no_rep") triggerHaptic("log")');
  });
});
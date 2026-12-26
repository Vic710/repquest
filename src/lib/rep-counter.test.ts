import { describe, expect, it } from "vitest";
import { HysteresisRepCounter, bodyLineScore } from "@/lib/rep-counter";
import { SKILL_TREE, prerequisitesMet, skillStatus } from "@/data/skill-tree";

describe("hysteresis rep counter", () => {
  it("counts one rep only after a full down-up cycle", () => {
    const counter = new HysteresisRepCounter({
      upAngle: 160,
      downAngle: 100,
      minDwellMs: 200,
    });
    counter.step(170, 0);
    counter.step(90, 100);
    counter.step(92, 180);
    const mid = counter.step(95, 260);
    expect(mid.reps).toBe(0);
    counter.step(168, 500);
    const done = counter.step(170, 560);
    expect(done.reps).toBe(1);
    expect(done.phase).toBe("TOP");
  });

  it("returns null form score before the first rep", () => {
    const counter = new HysteresisRepCounter({
      upAngle: 160,
      downAngle: 100,
      minDwellMs: 200,
    });
    counter.step(170, 0, 100);
    expect(counter.snapshot().formScore).toBeNull();
  });

  it("ignores a bounce that never dwells at the bottom", () => {
    const counter = new HysteresisRepCounter({
      upAngle: 160,
      downAngle: 100,
      minDwellMs: 250,
    });
    counter.step(90, 0);
    const snap = counter.step(170, 80);
    expect(snap.reps).toBe(0);
  });

  it("scores a sagging body line lower than a straight line", () => {
    expect(bodyLineScore(0.3, 0.5, 0.7)).toBeGreaterThan(bodyLineScore(0.3, 0.7, 0.7));
  });
});

describe("prerequisite DAG", () => {
  it("contains the 35 Sm3th skills", () => {
    expect(SKILL_TREE).toHaveLength(35);
  });

  it("locks muscle-up until pull-up and dip are mastered", () => {
    const muscleUp = SKILL_TREE.find((node) => node.id === "muscle-up")!;
    expect(prerequisitesMet(muscleUp, ["pullup"])).toBe(false);
    expect(skillStatus(muscleUp, ["pullup", "dip"])).toBe("current");
  });
});

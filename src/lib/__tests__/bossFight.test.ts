import { describe, expect, it } from "vitest";
import {
  applyBossRepVerdict,
  beginBossFight,
  bossHpFromTarget,
  createBossFight,
  getBossDemoSequence,
  judgeRepFromMetrics,
  refereeCue,
  BOSS_FORM_SCORE_MIN,
} from "@/lib/bossFight";
import { configForExercise } from "@/lib/rep-counter";

describe("bossFight", () => {
  it("clamps boss HP between 5 and 8", () => {
    expect(bossHpFromTarget(3)).toBe(5);
    expect(bossHpFromTarget(8)).toBe(8);
    expect(bossHpFromTarget(12)).toBe(8);
  });

  it("only drops HP on clean reps", () => {
    let state = beginBossFight(
      createBossFight({
        bossName: "Pull-Ups",
        exerciseId: "pullup",
        exerciseName: "Pull-Up",
        maxHp: 5,
      }),
    );
    state = applyBossRepVerdict(state, "no_rep", "No rep. Full depth.");
    expect(state.currentHp).toBe(5);
    expect(state.noReps).toBe(1);
    state = applyBossRepVerdict(state, "clean", "");
    expect(state.currentHp).toBe(4);
    expect(state.cleanReps).toBe(1);
  });

  it("enters victory at zero HP", () => {
    let state = beginBossFight(
      createBossFight({
        bossName: "Push-Ups",
        exerciseId: "pushup",
        exerciseName: "Push-Up",
        maxHp: 2,
      }),
    );
    state = applyBossRepVerdict(state, "clean", "");
    state = applyBossRepVerdict(state, "clean", "");
    expect(state.status).toBe("victory");
    expect(state.currentHp).toBe(0);
  });

  it("judges depth and form for rep metrics", () => {
    const config = configForExercise("Pull-Up");
    expect(
      judgeRepFromMetrics({
        minAngle: config.downAngle - 5,
        formScore: BOSS_FORM_SCORE_MIN,
        config,
      }),
    ).toBe("clean");
    expect(
      judgeRepFromMetrics({
        minAngle: config.downAngle + 30,
        formScore: 90,
        config,
      }),
    ).toBe("no_rep");
    expect(
      judgeRepFromMetrics({
        minAngle: config.downAngle - 5,
        formScore: 50,
        config,
      }),
    ).toBe("no_rep");
  });

  it("returns bilingual referee cues", () => {
    expect(refereeCue("en-IN", "no_depth")).toMatch(/No rep/i);
    expect(refereeCue("hi-IN", "no_depth")).toMatch(/no rep/i);
  });

  it("demo sequence includes a shallow rep before boss clear within 15s", () => {
    const steps = getBossDemoSequence("pull-up", 5);
    const shallow = steps.find((step) => step.verdict === "no_rep");
    const lastAt = steps[steps.length - 1]?.atMs ?? 0;
    expect(shallow).toBeTruthy();
    expect(lastAt).toBeLessThanOrEqual(14_000);
    const sim = beginBossFight(
      createBossFight({
        bossName: "Pull-Ups",
        exerciseId: "pullup",
        exerciseName: "Pull-Up",
        maxHp: 5,
      }),
    );
    let state = sim;
    for (const step of steps) {
      const cue =
        step.verdict === "no_rep"
          ? refereeCue("en-IN", "no_depth")
          : "Clean.";
      state = applyBossRepVerdict(state, step.verdict, cue);
    }
    expect(state.status).toBe("victory");
    expect(state.noReps).toBeGreaterThanOrEqual(1);
  });
});
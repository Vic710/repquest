import { describe, expect, it } from "vitest";
import { FORM_MOVEMENTS, analyzeForm } from "@/lib/pose";
import { HysteresisRepCounter, bodyLineScore, configForExercise } from "@/lib/rep-counter";
import { demoRepWave, landmarksForDemo, primaryAngleForExercise } from "@/lib/demoPose";

describe("synthetic demo poses", () => {
  for (const { id, exercise } of FORM_MOVEMENTS) {
    it(`generates valid landmarks for ${id}`, () => {
      const landmarks = landmarksForDemo(id, 0.5, false);
      expect(landmarks).toHaveLength(33);
      for (const lm of landmarks) {
        expect(lm.x).toBeGreaterThanOrEqual(0);
        expect(lm.x).toBeLessThanOrEqual(1);
        expect(lm.y).toBeGreaterThanOrEqual(0);
        expect(lm.y).toBeLessThanOrEqual(1);
      }
      const report = analyzeForm(landmarks, exercise);
      expect(report.angles.elbow).toBeGreaterThan(0);
    });
  }

  it("counts reps over a demo animation for push-ups", () => {
    const counter = new HysteresisRepCounter(configForExercise("Push-Up"));
    let reps = 0;
    let now = 0;
    for (let frame = 0; frame < 240; frame += 1) {
      now += 33;
      const wave = demoRepWave(now, 2000);
      const landmarks = landmarksForDemo("push-up", wave, false);
      const angle = primaryAngleForExercise("push-up", landmarks, "Push-Up");
      const line = bodyLineScore(
        landmarks[11]?.y ?? 0.3,
        landmarks[23]?.y ?? 0.5,
        landmarks[27]?.y ?? 0.8,
      );
      const snap = counter.step(angle, now, Math.round((line + 100) / 2));
      reps = snap.reps;
    }
    expect(reps).toBeGreaterThanOrEqual(2);
  });

  it("fault mode triggers warnings for shallow push-up and sagging plank", () => {
    const pushFault = analyzeForm(landmarksForDemo("push-up", 0.85, true), "Push-Up");
    expect(pushFault.faults.join(" ")).not.toMatch(/No major fault/i);

    const plankFault = analyzeForm(landmarksForDemo("plank", 0.3, true), "Plank");
    expect(plankFault.faults.join(" ")).toMatch(/sag/i);
  });

  it("advances plank hold timer samples with stable hip line when clean", () => {
    const clean = analyzeForm(landmarksForDemo("plank", 0.2, false), "Plank");
    expect(clean.faults.join(" ")).toMatch(/No major fault/i);
  });
});
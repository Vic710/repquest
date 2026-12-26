import { describe, expect, it } from "vitest";
import { FORM_MOVEMENTS, analyzeForm } from "@/lib/pose";
import { HysteresisRepCounter, bodyLineScore, configForExercise } from "@/lib/rep-counter";
import {
  DEMO_REP_PERIOD_MS,
  demoRepWave,
  generateDemoLandmarks,
  landmarksForDemo,
  primaryAngleForExercise,
} from "@/lib/demoPose";

const REP_MOVEMENTS = ["push-up", "squat", "pull-up", "dip", "pike-push-up"] as const;
const FRAME_MS = 1000 / 30;
const SIM_MS = 8000;

function hasRealFault(faults: string[]): boolean {
  return faults.some((line) => !/No major fault/i.test(line));
}

function simulateLiveDemo(movement: (typeof FORM_MOVEMENTS)[number]["id"], simulateFault: boolean) {
  const exercise = FORM_MOVEMENTS.find((item) => item.id === movement)?.exercise ?? "Push-Up";
  const counter = new HysteresisRepCounter(configForExercise(exercise));
  let reps = 0;
  let plankHoldFrames = 0;

  for (let frame = 0; frame < SIM_MS / FRAME_MS; frame += 1) {
    const elapsedMs = frame * FRAME_MS;
    const landmarks = generateDemoLandmarks(movement, elapsedMs, simulateFault);
    const line = bodyLineScore(
      landmarks[11]?.y ?? 0.3,
      landmarks[23]?.y ?? 0.5,
      landmarks[27]?.y ?? 0.8,
    );
    const angle = primaryAngleForExercise(movement, landmarks, exercise);
    const snap = counter.step(angle, elapsedMs, Math.round((line + 100) / 2));
    const report = analyzeForm(landmarks, exercise, { repPhase: snap.phase });

    if (movement === "plank") {
      if (!simulateFault && !hasRealFault(report.faults)) plankHoldFrames += 1;
      continue;
    }

    reps = snap.reps;
  }

  return {
    reps,
    plankHoldSeconds: Math.floor(plankHoldFrames / 30),
    faultsSeen: hasRealFault(
      analyzeForm(generateDemoLandmarks(movement, DEMO_REP_PERIOD_MS / 4, simulateFault), exercise).faults,
    ),
  };
}

function movementShowsFault(movement: (typeof FORM_MOVEMENTS)[number]["id"]): boolean {
  const exercise = FORM_MOVEMENTS.find((item) => item.id === movement)?.exercise ?? "Push-Up";
  const counter = new HysteresisRepCounter(configForExercise(exercise));
  for (let frame = 0; frame < SIM_MS / FRAME_MS; frame += 1) {
    const elapsedMs = frame * FRAME_MS;
    const landmarks = generateDemoLandmarks(movement, elapsedMs, true);
    const angle = primaryAngleForExercise(movement, landmarks, exercise);
    const snap = counter.step(angle, elapsedMs, 85);
    const wave = demoRepWave(elapsedMs, DEMO_REP_PERIOD_MS);
    const repPhase =
      movement === "pull-up" && wave >= 0.85
        ? "CONCENTRIC"
        : movement !== "plank" && wave >= 0.85
          ? "BOTTOM"
          : snap.phase;
    if (
      hasRealFault(analyzeForm(landmarks, exercise, { repPhase }).faults)
    ) {
      return true;
    }
  }
  return false;
}

describe("synthetic demo poses", () => {
  for (const { id, exercise } of FORM_MOVEMENTS) {
    it(`generates valid landmarks for ${id}`, () => {
      const landmarks = landmarksForDemo(id, 0.5, false);
      expect(landmarks).toHaveLength(33);
      const report = analyzeForm(landmarks, exercise);
      expect(report.angles.elbow).toBeGreaterThan(0);
    });
  }

  it("dip animation sweeps elbow through rep thresholds", () => {
    const samples = [0, 0.5, 1].map((wave) =>
      primaryAngleForExercise("dip", landmarksForDemo("dip", wave, false), "Dip"),
    );
    expect(Math.max(...samples)).toBeGreaterThanOrEqual(155);
    expect(Math.min(...samples)).toBeLessThanOrEqual(95);
  });

  it("pull-up animation sweeps elbow through rep thresholds", () => {
    const samples = [0, 0.5, 1].map((wave) =>
      primaryAngleForExercise("pull-up", landmarksForDemo("pull-up", wave, false), "Pull-Up"),
    );
    expect(Math.max(...samples)).toBeGreaterThanOrEqual(150);
    expect(Math.min(...samples)).toBeLessThanOrEqual(85);
  });

  it("counts at least 2 reps in 8s for all rep-based demo movements", () => {
    for (const movement of REP_MOVEMENTS) {
      const { reps } = simulateLiveDemo(movement, false);
      expect(reps, movement).toBeGreaterThanOrEqual(2);
    }
  });

  it("accumulates plank hold samples over 8 seconds when form is clean", () => {
    const { plankHoldSeconds } = simulateLiveDemo("plank", false);
    expect(plankHoldSeconds).toBeGreaterThanOrEqual(6);
  });

  it("simulateFault produces real form faults for all six movements", () => {
    for (const { id } of FORM_MOVEMENTS) {
      expect(movementShowsFault(id), id).toBe(true);
    }
  });
});
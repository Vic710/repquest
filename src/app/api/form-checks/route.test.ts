import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postFormCheck } from "@/app/api/form-checks/route";
import { GET as getState } from "@/app/api/state/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-form-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("POST /api/form-checks", () => {
  it("saves form-check scores and spoken cues", async () => {
    const response = await postFormCheck(
      new Request("http://localhost/api/form-checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Pike Push-Up",
          formScore: 86,
          repsDetected: 5,
          phase: "BOTTOM",
          telemetryJson: "Pike Push-Up: elbow 98°, hip 72°.",
          sarvamCritique: "Hips pike rakho, elbows 90 tak bend karo.",
        }),
      }),
    );
    expect(response.status).toBe(200);
    const saved = (await response.json()) as {
      formCheck: {
        exerciseName: string;
        formScore: number;
        repsDetected: number;
        sarvamCritique: string;
      };
      state: { formHistory: { exerciseName: string; formScore: number }[] };
    };
    expect(saved.formCheck.exerciseName).toBe("Pike Push-Up");
    expect(saved.formCheck.formScore).toBe(86);
    expect(saved.formCheck.repsDetected).toBe(5);
    expect(saved.formCheck.sarvamCritique).toContain("pike");
    expect(saved.state.formHistory[0]?.exerciseName).toBe("Pike Push-Up");

    const state = (await (await getState(new Request("http://localhost/api/state"))).json()) as {
      formHistory: { sarvamCritique: string }[];
      journey: { formChecks: number };
    };
    expect(state.formHistory[0]?.sarvamCritique).toContain("pike");
    expect(state.journey.formChecks).toBe(1);
  });

  it("rejects a form check without an exercise name", async () => {
    const response = await postFormCheck(
      new Request("http://localhost/api/form-checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formScore: 90 }),
      }),
    );
    expect(response.status).toBe(400);
  });
});

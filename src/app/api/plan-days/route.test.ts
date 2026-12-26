import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postPlanDay } from "@/app/api/plan-days/route";
import { GET as getState } from "@/app/api/state/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-plan-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("POST /api/plan-days", () => {
  it("completes a 30-day plan day and persists it across reload", async () => {
    const response = await postPlanDay(
      new Request("http://localhost/api/plan-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayNumber: 2 }),
      }),
    );
    expect(response.status).toBe(200);
    const saved = (await response.json()) as { completedDays: number[] };
    expect(saved.completedDays).toEqual([2]);

    resetDbForTests();
    const stateResponse = await getState(new Request("http://localhost/api/state"));
    const state = (await stateResponse.json()) as { completedDays: number[] };
    expect(state.completedDays).toEqual([2]);
  });

  it("is idempotent when the same day is completed twice", async () => {
    await postPlanDay(
      new Request("http://localhost/api/plan-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayNumber: 4 }),
      }),
    );
    const again = await postPlanDay(
      new Request("http://localhost/api/plan-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayNumber: 4 }),
      }),
    );
    const saved = (await again.json()) as { completedDays: number[] };
    expect(saved.completedDays).toEqual([4]);
  });

  it("rejects a day outside 1-30", async () => {
    const response = await postPlanDay(
      new Request("http://localhost/api/plan-days", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dayNumber: 31 }),
      }),
    );
    expect(response.status).toBe(400);
  });
});

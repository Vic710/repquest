import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST as postLog } from "@/app/api/logs/route";
import { POST as postSkill } from "@/app/api/skills/route";
import { GET as getState } from "@/app/api/state/route";
import { resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-skills-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("POST /api/skills", () => {
  it("masters a skill node without resetting today's sets", async () => {
    const logged = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Clean Pull-Ups",
          exerciseId: "pull-ups",
          reps: 8,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    expect(logged.status).toBe(200);

    const before = (await (await getState(new Request("http://localhost/api/state"))).json()) as {
      todaySets: { sets: number }[];
    };
    expect(before.todaySets).toHaveLength(1);

    const mastered = await postSkill(
      new Request("http://localhost/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nodeId: "pull-ups",
          status: "mastered",
          bestReps: 8,
        }),
      }),
    );
    expect(mastered.status).toBe(200);
    const payload = (await mastered.json()) as {
      progress: { nodeId: string; status: string };
      state: { todaySets: unknown[]; skillProgress: Record<string, string> };
    };
    expect(payload.progress.status).toBe("mastered");
    expect(payload.state.todaySets).toHaveLength(1);
    expect(payload.state.skillProgress["pull-ups"]).toBe("mastered");
  });

  it("rejects an unknown skill node id", async () => {
    const response = await postSkill(
      new Request("http://localhost/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nodeId: "not-a-real-node", status: "mastered" }),
      }),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a missing node or status", async () => {
    const response = await postSkill(
      new Request("http://localhost/api/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "mastered" }),
      }),
    );
    expect(response.status).toBe(400);
  });
});

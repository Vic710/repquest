import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE as deleteById, PATCH as patchById } from "@/app/api/logs/[id]/route";
import { POST as postLog } from "@/app/api/logs/route";
import { ensureProfile, insertSetLog, resetDbForTests } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-log-id-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

describe("DELETE /api/logs/[id]", () => {
  it("returns 401 in production when x-cursor-identity-v2 is forged", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    const response = await deleteById(
      new Request("http://localhost/api/logs/1730000000000-abc123", {
        method: "DELETE",
        headers: { "x-cursor-identity-v2": "forged.token" },
      }),
      { params: Promise.resolve({ id: "1730000000000-abc123" }) },
    );
    expect(response.status).toBe(401);
  });

  it("returns 400 for invalid id format", async () => {
    const response = await deleteById(
      new Request("http://localhost/api/logs/missing-log", { method: "DELETE" }),
      { params: Promise.resolve({ id: "missing-log" }) },
    );
    expect(response.status).toBe(400);
  });

  it("returns 404 when log is missing or owned by another athlete", async () => {
    ensureProfile("other-athlete");
    const foreign = insertSetLog({
      userId: "other-athlete",
      exerciseId: "push-standard",
      exerciseName: "Push-Ups",
      reps: 10,
      sets: 1,
      holdSeconds: null,
      rpe: null,
      xpEarned: 40,
      source: "manual",
      transcript: "",
      coachCue: "",
      languageCode: "en-IN",
      isNewPr: true,
    });

    const notFound = await deleteById(
      new Request(`http://localhost/api/logs/${foreign.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: foreign.id }) },
    );
    expect(notFound.status).toBe(404);

    const missing = await deleteById(
      new Request("http://localhost/api/logs/1730000000000-deadbeef", { method: "DELETE" }),
      { params: Promise.resolve({ id: "1730000000000-deadbeef" }) },
    );
    expect(missing.status).toBe(404);
  });

  it("deletes owned log and returns recomputed state", async () => {
    const logged = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Push-Ups",
          exerciseId: "push-standard",
          reps: 12,
          sets: 1,
          source: "manual",
        }),
      }),
    );
    expect(logged.status).toBe(200);
    const body = (await logged.json()) as { log: { id: string } };

    const response = await deleteById(
      new Request(`http://localhost/api/logs/${body.log.id}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: body.log.id }) },
    );
    expect(response.status).toBe(200);
    const undone = (await response.json()) as {
      deletedId: string;
      state: { recentLogs: unknown[]; profile: { currentStreak: number } };
    };
    expect(undone.deletedId).toBe(body.log.id);
    expect(undone.state.recentLogs).toHaveLength(0);
    expect(undone.state.profile.currentStreak).toBe(0);
  });
});

describe("PATCH /api/logs/[id]", () => {
  it("returns 400 for invalid id format", async () => {
    const response = await patchById(
      new Request("http://localhost/api/logs/bad", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reps: 10 }),
      }),
      { params: Promise.resolve({ id: "bad" }) },
    );
    expect(response.status).toBe(400);
  });

  it("updates owned log and returns recomputed state", async () => {
    const logged = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exerciseName: "Push-Ups",
          exerciseId: "push-standard",
          reps: 10,
          sets: 1,
          source: "manual",
          rpe: 7,
        }),
      }),
    );
    const body = (await logged.json()) as { log: { id: string } };

    const response = await patchById(
      new Request(`http://localhost/api/logs/${body.log.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reps: 15, rpe: 9 }),
      }),
      { params: Promise.resolve({ id: body.log.id }) },
    );
    expect(response.status).toBe(200);
    const patched = (await response.json()) as {
      log: { reps: number; rpe: number | null };
      state: { recentLogs: { reps: number }[] };
    };
    expect(patched.log.reps).toBe(15);
    expect(patched.log.rpe).toBe(9);
    expect(patched.state.recentLogs[0]?.reps).toBe(15);
  });
});
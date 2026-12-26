import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { resetDbForTests } from "@/lib/db";

const original = process.env.SARVAM_API_KEY;
let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-health-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
});

afterEach(() => {
  resetDbForTests();
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  if (original === undefined) {
    delete process.env.SARVAM_API_KEY;
  } else {
    process.env.SARVAM_API_KEY = original;
  }
  vi.restoreAllMocks();
});

describe("GET /api/health", () => {
  it("returns 200 with ok status and expected fields when DB is ready", async () => {
    delete process.env.SARVAM_API_KEY;
    const response = await GET();
    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.status).toBe("ok");
    expect(body.app).toBe("repquest");
    expect(body.sarvamConfigured).toBe(false);
    expect(body.dbReady).toBe(true);
    expect(typeof body.timestamp).toBe("string");
    expect(body.timestamp as string).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("reflects Sarvam configuration without leaking the key", async () => {
    process.env.SARVAM_API_KEY = "test-key-secret";
    const response = await GET();
    const text = await response.text();
    expect(text).not.toContain("test-key-secret");
    expect(text).not.toContain("SARVAM_API_KEY");
    const body = JSON.parse(text) as { sarvamConfigured: boolean };
    expect(body.sarvamConfigured).toBe(true);
  });

  it("returns 503 degraded when SQLite is unavailable", async () => {
    const db = await import("@/lib/db");
    vi.spyOn(db, "getDb").mockImplementation(() => {
      throw new Error("db offline at /secret/path");
    });
    const response = await GET();
    expect(response.status).toBe(503);
    const text = await response.text();
    expect(text).not.toMatch(/secret\/path/);
    expect(text).not.toMatch(/db offline/);
    const body = JSON.parse(text) as { status: string; dbReady: boolean };
    expect(body.status).toBe("degraded");
    expect(body.dbReady).toBe(false);
  });
});
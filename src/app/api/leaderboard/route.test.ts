import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/leaderboard/route";
import { ensureProfile, resetDbForTests, updateProfile } from "@/lib/db";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-api-leaderboard-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
  ensureProfile("local-athlete");
  updateProfile("local-athlete", { xp: 1200 });
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
});

describe("/api/leaderboard", () => {
  it("GET returns sorted entries", async () => {
    const post = await POST(
      new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: "JudgeOne",
          proofUrl: "https://video.example/watch/1",
        }),
      }),
    );
    expect(post.status).toBe(200);

    const get = await GET(
      new Request("http://localhost/api/leaderboard", {
        headers: { "x-repquest-user": "local-athlete" },
      }),
    );
    expect(get.status).toBe(200);
    const body = (await get.json()) as {
      entries: { handle: string; xp: number; userId?: string; isCurrentUser: boolean }[];
    };
    expect(body.entries[0]?.handle).toBe("JudgeOne");
    expect(body.entries[0]?.xp).toBe(1200);
    expect(body.entries[0]?.userId).toBeUndefined();
    expect(body.entries[0]?.isCurrentUser).toBe(true);
  });

  it("POST rejects spoofed short handle and bad proof URLs", async () => {
    const badHandle = await POST(
      new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: "a" }),
      }),
    );
    expect(badHandle.status).toBe(400);

    const badProof = await POST(
      new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: "valid_handle", proofUrl: "ftp://nope" }),
      }),
    );
    expect(badProof.status).toBe(400);
  });

  it("GET seeds sample benchmarks when the table is empty", async () => {
    const get = await GET(
      new Request("http://localhost/api/leaderboard", {
        headers: { "x-repquest-user": "local-athlete" },
      }),
    );
    expect(get.status).toBe(200);
    const body = (await get.json()) as {
      entries: { handle: string; isBenchmark?: boolean }[];
    };
    expect(body.entries.length).toBe(4);
    expect(body.entries[0]?.isBenchmark).toBe(true);
    expect(body.entries.some((e) => e.handle === "Arjun_Mumbai")).toBe(true);
  });

  it("GET verifiedOnly filters to proof-backed entries", async () => {
    ensureProfile("athlete-a");
    ensureProfile("athlete-b");
    await POST(
      new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-repquest-user": "athlete-a",
        },
        body: JSON.stringify({ handle: "NoProof" }),
      }),
    );
    await POST(
      new Request("http://localhost/api/leaderboard", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-repquest-user": "athlete-b",
        },
        body: JSON.stringify({
          handle: "WithProof",
          proofUrl: "https://cdn.example/proof.mp4",
        }),
      }),
    );

    const filtered = await GET(
      new Request("http://localhost/api/leaderboard?verifiedOnly=1", {
        headers: { "x-repquest-user": "athlete-a" },
      }),
    );
    const data = (await filtered.json()) as { entries: { handle: string }[] };
    expect(data.entries.some((entry) => entry.handle === "WithProof")).toBe(true);
    expect(data.entries.some((entry) => entry.handle === "NoProof")).toBe(false);
  });
});
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/health/route";

const original = process.env.SARVAM_API_KEY;

afterEach(() => {
  if (original === undefined) {
    delete process.env.SARVAM_API_KEY;
  } else {
    process.env.SARVAM_API_KEY = original;
  }
});

describe("GET /api/health", () => {
  it("reports when Sarvam is not configured", async () => {
    delete process.env.SARVAM_API_KEY;
    const response = await GET();
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      sarvamConfigured: false,
    });
  });

  it("reports when Sarvam is configured", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const response = await GET();
    await expect(response.json()).resolves.toEqual({
      ok: true,
      sarvamConfigured: true,
    });
  });
});

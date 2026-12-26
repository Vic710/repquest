import { afterEach, describe, expect, it } from "vitest";
import { POST as postCoach } from "@/app/api/coach/route";
import { POST as postScan } from "@/app/api/sarvam/scan-workout/route";
import { rateLimitKeyForVerifiedCaller } from "@/lib/caller";
import { checkSlidingRateLimit, resetRateLimitsForTests } from "@/lib/rateLimit";

function spoofHeaders(): HeadersInit {
  return {
    "Content-Type": "application/json",
    "x-repquest-user": "spoofed-athlete-999",
    "x-forwarded-for": "203.0.113.77",
    "x-real-ip": "198.51.100.42",
  };
}

afterEach(() => {
  resetRateLimitsForTests();
});

describe("rate limit caller identity", () => {
  it("keeps /api/sarvam/scan-workout blocked after quota even with spoofed headers", async () => {
    for (let i = 0; i < 10; i += 1) {
      const response = await postScan(
        new Request("http://localhost/api/sarvam/scan-workout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ demo: true }),
        }),
      );
      expect(response.status).toBe(200);
    }

    const blocked = await postScan(
      new Request("http://localhost/api/sarvam/scan-workout", {
        method: "POST",
        headers: spoofHeaders(),
        body: JSON.stringify({ demo: true }),
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });

  it("keeps /api/coach blocked after quota even with spoofed headers", async () => {
    const body = JSON.stringify({ text: "8 pull ups", language_code: "en-IN" });
    const callerKey = rateLimitKeyForVerifiedCaller("user:dev");
    for (let i = 0; i < 30; i += 1) {
      expect(checkSlidingRateLimit(callerKey, "coach", "standard").allowed).toBe(true);
    }

    const blocked = await postCoach(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: spoofHeaders(),
        body,
      }),
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
  });
});
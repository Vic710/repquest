import { describe, expect, it, afterEach } from "vitest";
import { csvEscape } from "@/lib/exportData";
import {
  LIMITS,
  validateAudioUpload,
  validateScanUpload,
} from "@/lib/inputValidation";
import {
  checkSlidingRateLimit,
  rateLimitExceededResponse,
  resetRateLimitsForTests,
} from "@/lib/rateLimit";
import { sanitizeErrorForClient } from "@/lib/security";

afterEach(() => {
  resetRateLimitsForTests();
});

describe("sliding-window rate limiter", () => {
  it("allows requests within quota and isolates callers", () => {
    for (let i = 0; i < 30; i += 1) {
      expect(checkSlidingRateLimit("user:a", "tts", "standard").allowed).toBe(true);
    }
    const blocked = checkSlidingRateLimit("user:a", "tts", "standard");
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      const response = rateLimitExceededResponse(blocked.retryAfterSec);
      expect(response.status).toBe(429);
      expect(response.headers.get("Retry-After")).toBe(String(blocked.retryAfterSec));
    }
    expect(checkSlidingRateLimit("user:b", "tts", "standard").allowed).toBe(true);
  });

  it("applies a lower heavy-tier quota", () => {
    for (let i = 0; i < 10; i += 1) {
      expect(checkSlidingRateLimit("user:heavy", "scan", "heavy").allowed).toBe(true);
    }
    expect(checkSlidingRateLimit("user:heavy", "scan", "heavy").allowed).toBe(false);
  });
});

describe("upload validators", () => {
  it("rejects oversized audio with 413", () => {
    const blob = new Blob([new Uint8Array(LIMITS.sttAudioBytes + 1)], { type: "audio/webm" });
    const res = validateAudioUpload(blob, LIMITS.sttAudioBytes);
    expect(res?.status).toBe(413);
  });

  it("rejects disallowed MIME types with 400", () => {
    const blob = new Blob(["x"], { type: "application/pdf" });
    const res = validateAudioUpload(blob, LIMITS.sttAudioBytes);
    expect(res?.status).toBe(400);
  });

  it("rejects disallowed scan MIME with 400", () => {
    const blob = new Blob(["x"], { type: "text/plain" });
    const res = validateScanUpload(blob, "notes.txt", LIMITS.scanBytes);
    expect(res?.status).toBe(400);
  });
});

describe("CSV formula injection neutralization", () => {
  it("prefixes dangerous spreadsheet formulas", () => {
    expect(csvEscape("=CMD|'/c calc'")).toMatch(/^'=CMD/);
    expect(csvEscape("+1")).toBe("'+1");
    expect(csvEscape("@SUM(A1:A2)")).toMatch(/^'@SUM/);
  });
});

describe("error sanitizer", () => {
  it("strips api keys and stack traces", () => {
    expect(sanitizeErrorForClient("key sk_live_abcd1234efgh leaked")).not.toMatch(/sk_live/);
    expect(sanitizeErrorForClient("Error at /agent/repos/foo.ts (12:3)")).toBe(
      "Unexpected server error",
    );
    expect(sanitizeErrorForClient("SARVAM_API_KEY=secret")).not.toMatch(/secret/);
  });
});
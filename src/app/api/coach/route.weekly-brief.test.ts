import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/coach/route";

vi.mock("@/lib/caller", () => ({
  attachGuestSessionIfNeeded: (_request: Request, response: Response) => response,
  requireAthleteId: vi.fn(async () => "athlete-test"),
  requireSignedInCaller: vi.fn(async () => null),
  verifiedRateLimitCallerId: vi.fn(async () => "rate-test"),
}));

vi.mock("@/lib/rate-limit", () => ({
  enforceRateLimit: vi.fn(() => null),
  readLimitedBytes: vi.fn(async (request: Request) => request.arrayBuffer()),
}));

vi.mock("@/lib/userProfileDb", () => ({
  ensureUserProfile: vi.fn(() => ({
    coachPersona: "encouraging",
    goal: "first-10-pullups",
    language: "en-IN",
  })),
}));

describe("coach route weekly_brief fallback", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns 200 fallback when Sarvam echoes placeholders", async () => {
    process.env.SARVAM_API_KEY = "test-key";
    const bad = JSON.stringify({ win: "...", balance: "...", nextFocus: "..." });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          choices: [{ message: { content: bad } }],
        }),
      ),
    );

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "7-day stats only. Active days 2/7; sets 4; reps 32; hold 0s; verified 0.",
          language_code: "en-IN",
          mode: "weekly_brief",
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = (await response.json()) as { source: string; weeklyBrief: unknown };
    expect(data.source).toBe("fallback");
    expect(data.weeklyBrief).toBeNull();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
  });
});
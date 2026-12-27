import { describe, expect, it, vi } from "vitest";
import {
  GUEST_COOKIE_NAME,
  guestSetCookieHeader,
  mintGuestAthleteId,
  parseGuestCookie,
  verifyGuestCookieValue,
} from "@/lib/guestSession";

describe("guestSession", () => {
  it("round-trips a signed guest cookie", () => {
    vi.stubEnv("REPQUEST_SESSION_SECRET", "test-secret");
    const athleteId = mintGuestAthleteId();
    const header = guestSetCookieHeader(athleteId);
    const value = header.split(";")[0].split("=")[1];
    const request = new Request("http://localhost/api/state", {
      headers: { cookie: `${GUEST_COOKIE_NAME}=${value}` },
    });
    const parsed = parseGuestCookie(request);
    expect(parsed.valid).toBe(true);
    expect(parsed.athleteId).toBe(athleteId);
    vi.unstubAllEnvs();
  });

  it("rejects tampered signatures", () => {
    vi.stubEnv("REPQUEST_SESSION_SECRET", "test-secret");
    const athleteId = mintGuestAthleteId();
    expect(verifyGuestCookieValue(`${athleteId}.bad-signature`)).toBe(false);
    vi.unstubAllEnvs();
  });
});
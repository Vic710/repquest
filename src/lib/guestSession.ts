import { createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

export const GUEST_COOKIE_NAME = "rq_guest";
const GUEST_ID_PATTERN =
  /^guest:[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let ephemeralSecret: string | null = null;

function sessionSecret(): string {
  const configured =
    process.env.REPQUEST_SESSION_SECRET?.trim() ||
    process.env.SARVAM_API_KEY?.trim();
  if (configured) return configured;
  if (!ephemeralSecret) {
    ephemeralSecret = randomBytes(32).toString("hex");
  }
  return ephemeralSecret;
}

function signGuestAthleteId(athleteId: string): string {
  return createHmac("sha256", sessionSecret())
    .update(athleteId, "utf8")
    .digest("base64url");
}

export function mintGuestAthleteId(): string {
  return `guest:${randomUUID()}`;
}

function cookieSecure(): boolean {
  return process.env.NODE_ENV === "production";
}

export function guestSetCookieHeader(athleteId: string): string {
  const sig = signGuestAthleteId(athleteId);
  const value = `${athleteId}.${sig}`;
  const parts = [
    `${GUEST_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=31536000",
  ];
  if (cookieSecure()) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

function readCookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const segment of cookieHeader.split(";")) {
    const trimmed = segment.trim();
    if (!trimmed.startsWith(`${name}=`)) continue;
    return trimmed.slice(name.length + 1);
  }
  return null;
}

export function parseGuestCookie(request: Request): {
  athleteId: string;
  valid: boolean;
} {
  const raw = readCookieValue(request.headers.get("cookie"), GUEST_COOKIE_NAME);
  if (!raw) {
    return { athleteId: "", valid: false };
  }
  const lastDot = raw.lastIndexOf(".");
  if (lastDot <= 0) {
    return { athleteId: "", valid: false };
  }
  const athleteId = raw.slice(0, lastDot);
  const sig = raw.slice(lastDot + 1);
  if (!GUEST_ID_PATTERN.test(athleteId) || !sig) {
    return { athleteId: "", valid: false };
  }
  const expected = signGuestAthleteId(athleteId);
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return { athleteId: "", valid: false };
    }
  } catch {
    return { athleteId: "", valid: false };
  }
  return { athleteId, valid: true };
}

export function shouldMintGuestCookieForPage(request: Request): string | null {
  if (request.headers.get("x-cursor-identity-v2")?.trim()) {
    return null;
  }
  if (parseGuestCookie(request).valid) {
    return null;
  }
  return guestSetCookieHeader(mintGuestAthleteId());
}

export function resolveGuestSession(request: Request): {
  athleteId: string;
  setCookieHeader?: string;
} {
  const parsed = parseGuestCookie(request);
  if (parsed.valid) {
    return { athleteId: parsed.athleteId };
  }
  const athleteId = mintGuestAthleteId();
  return { athleteId, setCookieHeader: guestSetCookieHeader(athleteId) };
}

/** Exposed for unit tests */
export function verifyGuestCookieValue(raw: string): boolean {
  const lastDot = raw.lastIndexOf(".");
  if (lastDot <= 0) return false;
  const athleteId = raw.slice(0, lastDot);
  const sig = raw.slice(lastDot + 1);
  if (!GUEST_ID_PATTERN.test(athleteId)) return false;
  const expected = signGuestAthleteId(athleteId);
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
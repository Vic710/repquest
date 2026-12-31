import { getIdentity, type IdentityFailureReason } from "../../cursor/identity";
import {
  guestSetCookieHeader,
  mintGuestAthleteId,
  parseGuestCookie,
} from "@/lib/guestSession";
import { readCookie, SESSION_COOKIE_NAME } from "@/lib/auth/sessionCookie";
import { findUserById, userIdForSessionToken } from "@/lib/auth/store";
import { releaseRequiresAccount, releaseRequiresSubscription } from "@/lib/releaseFlags";
import { getSubscription, subscriptionAllowsAccess } from "@/lib/subscriptionStore";

type CallerResolution =
  | {
      ok: true;
      athleteId: string;
      rateLimitId: string;
      setCookieHeader?: string;
    }
  | { ok: false; response: Response };

const pendingGuestCookies = new WeakMap<Request, string>();
const resolutionCache = new WeakMap<Request, CallerResolution | Response>();

function isGuestEligibleReason(reason: IdentityFailureReason): boolean {
  return reason === "missing_header" || reason === "app_id_unset";
}

function unauthorizedResponse(reason: IdentityFailureReason): Response {
  return Response.json({ error: "unauthorized", reason }, { status: 401 });
}

function localAthleteId(request: Request): string {
  const headerId = request.headers.get("x-repquest-user")?.trim() ?? "";
  if (/^[a-zA-Z0-9._:-]{1,64}$/.test(headerId)) {
    return headerId;
  }
  return "local-athlete";
}

type ResolveCallerOptions = {
  /** Mint a signed guest cookie only on session-establish routes (e.g. GET /api/state). */
  allowGuestMint?: boolean;
};

export function sessionUserIdFromRequest(request: Request): string | null {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (!token) return null;
  try {
    return userIdForSessionToken(token);
  } catch {
    return null;
  }
}

function releaseAccountBlock(request: Request): Response | null {
  if (!releaseRequiresAccount()) return null;
  const userId = sessionUserIdFromRequest(request);
  if (!userId) {
    return Response.json({ error: "unauthorized", reason: "sign_in_required" }, { status: 401 });
  }
  const user = findUserById(userId);
  if (!user?.emailVerified) {
    return Response.json({ error: "email_unverified" }, { status: 403 });
  }
  return null;
}

export function premiumAccessBlock(userId: string): Response | null {
  if (!releaseRequiresSubscription()) return null;
  if (!userId.startsWith("user:")) {
    return Response.json({ error: "subscription_required" }, { status: 402 });
  }
  if (!subscriptionAllowsAccess(getSubscription(userId))) {
    return Response.json({ error: "subscription_required" }, { status: 402 });
  }
  return null;
}

async function resolveCaller(
  request: Request,
  options: ResolveCallerOptions = {},
): Promise<CallerResolution | Response> {
  const cached = resolutionCache.get(request);
  if (cached) {
    return cached;
  }

  const sessionUserId = sessionUserIdFromRequest(request);
  if (sessionUserId) {
    const result: CallerResolution = {
      ok: true,
      athleteId: sessionUserId,
      rateLimitId: sessionUserId,
    };
    resolutionCache.set(request, result);
    return result;
  }

  const accountBlock = releaseAccountBlock(request);
  if (accountBlock) {
    resolutionCache.set(request, accountBlock);
    return accountBlock;
  }

  const identity = await getIdentity(request);
  if (identity.verified === true) {
    const result: CallerResolution = {
      ok: true,
      athleteId: identity.sub,
      rateLimitId: identity.sub,
    };
    resolutionCache.set(request, result);
    return result;
  }

  if (!isGuestEligibleReason(identity.reason)) {
    const response = unauthorizedResponse(identity.reason);
    resolutionCache.set(request, response);
    return response;
  }

  const guest = parseGuestCookie(request);
  if (guest.valid) {
    const result: CallerResolution = {
      ok: true,
      athleteId: guest.athleteId,
      rateLimitId: guest.athleteId,
    };
    resolutionCache.set(request, result);
    return result;
  }

  if (options.allowGuestMint && process.env.NODE_ENV === "production") {
    const athleteId = mintGuestAthleteId();
    const setCookieHeader = guestSetCookieHeader(athleteId);
    pendingGuestCookies.set(request, setCookieHeader);
    const result: CallerResolution = {
      ok: true,
      athleteId,
      rateLimitId: athleteId,
      setCookieHeader,
    };
    resolutionCache.set(request, result);
    return result;
  }

  if (process.env.NODE_ENV !== "production") {
    const athleteId = localAthleteId(request);
    const result: CallerResolution = {
      ok: true,
      athleteId,
      rateLimitId: "local-dev-viewer",
    };
    resolutionCache.set(request, result);
    return result;
  }

  const response = unauthorizedResponse("missing_header");
  resolutionCache.set(request, response);
  return response;
}

/** Attach a minted signed guest cookie when this request established a new session. */
export function attachGuestSessionIfNeeded(
  request: Request,
  response: Response,
): Response {
  const setCookie = pendingGuestCookies.get(request);
  if (!setCookie) {
    return response;
  }
  pendingGuestCookies.delete(request);
  const headers = new Headers(response.headers);
  headers.append("Set-Cookie", setCookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export function apiJson(
  request: Request,
  data: unknown,
  init?: ResponseInit,
): Response {
  return attachGuestSessionIfNeeded(request, Response.json(data, init));
}

export async function requireSignedInCaller(
  request: Request,
): Promise<Response | null> {
  const sessionUserId = sessionUserIdFromRequest(request);
  if (sessionUserId) {
    return premiumAccessBlock(sessionUserId);
  }
  const accountBlock = releaseAccountBlock(request);
  if (accountBlock) return accountBlock;

  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  const identity = await getIdentity(request);
  if (identity.verified === true) {
    return null;
  }

  if (!isGuestEligibleReason(identity.reason)) {
    return unauthorizedResponse(identity.reason);
  }

  const guest = parseGuestCookie(request);
  if (guest.valid) {
    return null;
  }

  return unauthorizedResponse("missing_header");
}

export async function requireAthleteId(
  request: Request,
  options: ResolveCallerOptions = {},
): Promise<string | Response> {
  const sessionUserId = sessionUserIdFromRequest(request);
  if (sessionUserId) {
    return sessionUserId;
  }
  const accountBlock = releaseAccountBlock(request);
  if (accountBlock) return accountBlock;

  if (process.env.NODE_ENV !== "production") {
    return localAthleteId(request);
  }

  const resolved = await resolveCaller(request, options);
  if (resolved instanceof Response) {
    return resolved;
  }
  if (!resolved.ok) {
    return resolved.response;
  }
  return resolved.athleteId;
}

/**
 * Stable rate-limit identity from verified Cursor viewer or signed guest session.
 * Never uses spoofable headers such as x-repquest-user or x-forwarded-for.
 */
export async function verifiedRateLimitCallerId(
  request: Request,
): Promise<string | Response> {
  return establishedRateLimitId(request);
}

async function establishedRateLimitId(request: Request): Promise<string | Response> {
  if (process.env.NODE_ENV !== "production") {
    const identity = await getIdentity(request);
    if (identity.verified === true) {
      return identity.sub;
    }
    return "local-dev-viewer";
  }

  const identity = await getIdentity(request);
  if (identity.verified === true) {
    return identity.sub;
  }

  if (!isGuestEligibleReason(identity.reason)) {
    return unauthorizedResponse(identity.reason);
  }

  const guest = parseGuestCookie(request);
  if (guest.valid) {
    return guest.athleteId;
  }

  return unauthorizedResponse("missing_header");
}

export function rateLimitKeyForVerifiedCaller(callerId: string): string {
  return `verified:${callerId}`;
}

export async function requireVerifiedCaller(
  request: Request,
): Promise<Response | null> {
  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  const identity = await getIdentity(request);
  if (identity.verified === true) {
    return null;
  }

  return unauthorizedResponse(identity.reason);
}

/** Enforce verified or guest caller before SQLite writes or Sarvam calls. */
export async function requireMutatingCaller(
  request: Request,
): Promise<string | Response> {
  const blocked = await requireSignedInCaller(request);
  if (blocked) return blocked;
  return requireAthleteId(request);
}

import { getIdentity, type IdentityFailureReason } from "../../cursor/identity";
import { resolveGuestSession } from "@/lib/guestSession";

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

async function resolveCaller(request: Request): Promise<CallerResolution | Response> {
  const cached = resolutionCache.get(request);
  if (cached) {
    return cached;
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

  const guest = resolveGuestSession(request);
  const result: CallerResolution = {
    ok: true,
    athleteId: guest.athleteId,
    rateLimitId: guest.athleteId,
    setCookieHeader: guest.setCookieHeader,
  };
  if (guest.setCookieHeader) {
    pendingGuestCookies.set(request, guest.setCookieHeader);
  }
  resolutionCache.set(request, result);
  return result;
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
  const identity = await getIdentity(request);
  if (identity.verified === true) {
    return null;
  }

  if (!isGuestEligibleReason(identity.reason)) {
    return unauthorizedResponse(identity.reason);
  }

  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  await resolveCaller(request);
  return null;
}

export async function requireAthleteId(
  request: Request,
): Promise<string | Response> {
  if (process.env.NODE_ENV !== "production") {
    return localAthleteId(request);
  }

  const resolved = await resolveCaller(request);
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
  if (process.env.NODE_ENV !== "production") {
    const identity = await getIdentity(request);
    if (identity.verified === true) {
      return identity.sub;
    }
    return "local-dev-viewer";
  }

  const resolved = await resolveCaller(request);
  if (resolved instanceof Response) {
    return resolved;
  }
  if (!resolved.ok) {
    return resolved.response;
  }
  return resolved.rateLimitId;
}

export function rateLimitKeyForVerifiedCaller(callerId: string): string {
  return `verified:${callerId}`;
}

export async function requireVerifiedCaller(
  request: Request,
): Promise<Response | null> {
  return requireSignedInCaller(request);
}

/** Enforce verified or guest caller before SQLite writes or Sarvam calls. */
export async function requireMutatingCaller(
  request: Request,
): Promise<string | Response> {
  const blocked = await requireSignedInCaller(request);
  if (blocked) return blocked;
  return requireAthleteId(request);
}

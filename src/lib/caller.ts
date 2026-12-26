import { requireIdentity } from "../../cursor/identity";

export async function requireSignedInCaller(
  request: Request,
): Promise<Response | null> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    return identity;
  }

  if (process.env.NODE_ENV === "production" && identity.verified !== true) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

export async function requireAthleteId(
  request: Request,
): Promise<string | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    if (process.env.NODE_ENV !== "production") {
      return localAthleteId(request);
    }
    return identity;
  }

  if (process.env.NODE_ENV === "production" && identity.verified !== true) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (process.env.NODE_ENV !== "production") {
    return localAthleteId(request);
  }

  return identity.sub;
}

function localAthleteId(request: Request): string {
  const headerId = request.headers.get("x-repquest-user")?.trim() ?? "";
  if (/^[a-zA-Z0-9._:-]{1,64}$/.test(headerId)) {
    return headerId;
  }
  return "local-athlete";
}

/**
 * Stable rate-limit identity from the verified (or local simulated) Cursor viewer.
 * Never uses spoofable headers such as x-repquest-user or x-forwarded-for.
 */
export async function verifiedRateLimitCallerId(
  request: Request,
): Promise<string | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    if (process.env.NODE_ENV !== "production") {
      return "local-dev-viewer";
    }
    return identity;
  }

  if (process.env.NODE_ENV === "production" && identity.verified !== true) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return identity.sub;
}

export function rateLimitKeyForVerifiedCaller(callerId: string): string {
  return `verified:${callerId}`;
}

export async function requireVerifiedCaller(
  request: Request,
): Promise<Response | null> {
  return requireSignedInCaller(request);
}

/** Enforce verified caller before SQLite writes or Sarvam calls. */
export async function requireMutatingCaller(
  request: Request,
): Promise<string | Response> {
  const blocked = await requireSignedInCaller(request);
  if (blocked) return blocked;
  return requireAthleteId(request);
}

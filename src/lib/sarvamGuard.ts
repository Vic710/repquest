import {
  attachGuestSessionIfNeeded,
  requireSignedInCaller,
  requireVerifiedCaller,
  verifiedRateLimitCallerId,
} from "@/lib/caller";
import type { RateLimitTier } from "@/lib/rateLimit";
import { enforceRateLimit, rejectOversizedBody } from "@/lib/rate-limit";

export { requireVerifiedCaller };

export function capPayload(request: Request, maxBytes: number): Response | null {
  return rejectOversizedBody(request, maxBytes);
}

export function sarvamJsonResponse(
  request: Request,
  data: unknown,
  init?: ResponseInit,
): Response {
  return attachGuestSessionIfNeeded(request, Response.json(data, init));
}

type GuardSarvamOptions = {
  /** Paid voice clone — verified Cursor viewers only (no guest sessions). */
  verifyOnly?: boolean;
};

export async function guardSarvamRoute(
  request: Request,
  route: string,
  maxBytes: number,
  tier: RateLimitTier = "standard",
  options: GuardSarvamOptions = {},
): Promise<Response | null> {
  const unauthorized = options.verifyOnly
    ? await requireVerifiedCaller(request)
    : await requireSignedInCaller(request);
  if (unauthorized) {
    return attachGuestSessionIfNeeded(request, unauthorized);
  }

  const callerId = await verifiedRateLimitCallerId(request);
  if (callerId instanceof Response) {
    return attachGuestSessionIfNeeded(request, callerId);
  }

  const oversized = capPayload(request, maxBytes);
  if (oversized) {
    return attachGuestSessionIfNeeded(request, oversized);
  }
  const limited = enforceRateLimit(route, callerId, tier);
  if (limited) {
    return attachGuestSessionIfNeeded(request, limited);
  }
  return null;
}
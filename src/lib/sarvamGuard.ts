import {
  requireVerifiedCaller,
  verifiedRateLimitCallerId,
} from "@/lib/caller";
import type { RateLimitTier } from "@/lib/rateLimit";
import { enforceRateLimit, rejectOversizedBody } from "@/lib/rate-limit";

export { requireVerifiedCaller };

export function capPayload(request: Request, maxBytes: number): Response | null {
  return rejectOversizedBody(request, maxBytes);
}

export async function guardSarvamRoute(
  request: Request,
  route: string,
  maxBytes: number,
  tier: RateLimitTier = "standard",
): Promise<Response | null> {
  const unauthorized = await requireVerifiedCaller(request);
  if (unauthorized) return unauthorized;

  const callerId = await verifiedRateLimitCallerId(request);
  if (callerId instanceof Response) return callerId;

  const oversized = capPayload(request, maxBytes);
  if (oversized) return oversized;
  return enforceRateLimit(route, callerId, tier);
}
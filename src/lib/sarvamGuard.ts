import { requireVerifiedCaller } from "@/lib/caller";
import type { RateLimitTier } from "@/lib/rateLimit";
import { enforceRateLimit, rejectOversizedBody } from "@/lib/rate-limit";

export { requireVerifiedCaller };

export function checkRateLimit(
  request: Request,
  route: string,
  tier: RateLimitTier = "standard",
): Response | null {
  return enforceRateLimit(request, route, tier);
}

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
  const oversized = capPayload(request, maxBytes);
  if (oversized) return oversized;
  return checkRateLimit(request, route, tier);
}
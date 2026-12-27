import {
  rateLimitKeyForVerifiedCaller,
  requireAthleteId,
  verifiedRateLimitCallerId,
} from "@/lib/caller";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { RateLimitTier } from "@/lib/rateLimit";

/**
 * Auth + generous sliding rate limit for athlete write routes.
 */
export async function guardAthleteWrite(
  request: Request,
  route: string,
  tier: RateLimitTier = "standard",
): Promise<string | Response> {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const verifiedId = await verifiedRateLimitCallerId(request);
  const rateKey =
    verifiedId instanceof Response
      ? rateLimitKeyForVerifiedCaller(userId)
      : rateLimitKeyForVerifiedCaller(verifiedId);

  const limited = enforceRateLimit(route, rateKey, tier);
  if (limited) {
    return limited;
  }

  return userId;
}
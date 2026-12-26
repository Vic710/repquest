import { callerKeyFromRequest } from "@/lib/caller";

export type RateLimitTier = "standard" | "heavy";

const TIERS: Record<RateLimitTier, { windowMs: number; max: number }> = {
  standard: { windowMs: 60_000, max: 30 },
  heavy: { windowMs: 60_000, max: 10 },
};

type Window = { timestamps: number[] };

const store = new Map<string, Window>();

export function resetRateLimitsForTests(): void {
  store.clear();
}

function limitKey(callerKey: string, route: string): string {
  return `${callerKey}::${route}`;
}

export function checkSlidingRateLimit(
  callerKey: string,
  route: string,
  tier: RateLimitTier = "standard",
): { allowed: true } | { allowed: false; retryAfterSec: number } {
  const { windowMs, max } = TIERS[tier];
  const now = Date.now();
  const key = limitKey(callerKey, route);
  const entry = store.get(key) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((t) => now - t < windowMs);

  if (entry.timestamps.length >= max) {
    const oldest = entry.timestamps[0] ?? now;
    const retryAfterMs = Math.max(1, oldest + windowMs - now);
    store.set(key, entry);
    return { allowed: false, retryAfterSec: Math.ceil(retryAfterMs / 1000) };
  }

  entry.timestamps.push(now);
  store.set(key, entry);
  return { allowed: true };
}

export function rateLimitExceededResponse(retryAfterSec: number): Response {
  return Response.json(
    { error: "Too many requests. Try again shortly." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSec) },
    },
  );
}

export function enforceSlidingRateLimit(
  request: Request,
  route: string,
  tier: RateLimitTier = "standard",
  callerId?: string,
): Response | null {
  const callerKey = callerId ? `id:${callerId}` : callerKeyFromRequest(request);
  const result = checkSlidingRateLimit(callerKey, route, tier);
  if (result.allowed) return null;
  return rateLimitExceededResponse(result.retryAfterSec);
}
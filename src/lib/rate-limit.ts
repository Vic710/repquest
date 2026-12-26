import { enforceSlidingRateLimit, type RateLimitTier } from "@/lib/rateLimit";

export { resetRateLimitsForTests } from "@/lib/rateLimit";

export function rejectOversizedBody(
  request: Request,
  maxBytes: number,
): Response | null {
  const raw = request.headers.get("content-length");
  if (!raw) {
    return null;
  }

  const size = Number(raw);
  if (!Number.isFinite(size) || size < 0 || size > maxBytes) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }

  return null;
}

export async function readLimitedBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array | Response> {
  const oversized = rejectOversizedBody(request, maxBytes);
  if (oversized) {
    return oversized;
  }

  const buffer = new Uint8Array(await request.arrayBuffer());
  if (buffer.byteLength > maxBytes) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }

  return buffer;
}

export function enforceRateLimit(
  request: Request,
  route: string,
  tier: RateLimitTier = "standard",
  callerId?: string,
): Response | null {
  return enforceSlidingRateLimit(request, route, tier, callerId);
}
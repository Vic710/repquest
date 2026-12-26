import { requireSignedInCaller } from "@/lib/caller";
import { enforceRateLimit, rejectOversizedBody } from "@/lib/rate-limit";

export async function requireVerifiedCaller(
  request: Request,
): Promise<Response | null> {
  return requireSignedInCaller(request);
}

export function checkRateLimit(route: string): Response | null {
  return enforceRateLimit(route);
}

export function capPayload(request: Request, maxBytes: number): Response | null {
  return rejectOversizedBody(request, maxBytes);
}

export async function guardSarvamRoute(
  request: Request,
  route: string,
  maxBytes: number,
): Promise<Response | null> {
  const unauthorized = await requireVerifiedCaller(request);
  if (unauthorized) return unauthorized;
  const oversized = capPayload(request, maxBytes);
  if (oversized) return oversized;
  return checkRateLimit(route);
}

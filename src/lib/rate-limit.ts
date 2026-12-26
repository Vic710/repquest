const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "local";
  return ip;
}

export function enforceRateLimit(request: Request, route: string): Response | null {
  const now = Date.now();
  const key = `${route}:${clientKey(request)}`;
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return null;
  }

  if (current.count >= MAX_REQUESTS) {
    return Response.json(
      { error: "Too many coach requests. Wait a minute and try again." },
      { status: 429 },
    );
  }

  current.count += 1;
  return null;
}

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 30;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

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

export function enforceRateLimit(route: string): Response | null {
  const now = Date.now();
  const current = buckets.get(route);

  if (!current || current.resetAt <= now) {
    buckets.set(route, { count: 1, resetAt: now + WINDOW_MS });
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

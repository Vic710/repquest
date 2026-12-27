import { readLimitedBytes } from "@/lib/rate-limit";

export function jsonBodyError(message: string, status = 400): Response {
  return Response.json({ error: message }, { status });
}

export async function readJsonObjectBody(
  request: Request,
  maxBytes: number,
): Promise<Record<string, unknown> | Response> {
  const raw = await readLimitedBytes(request, maxBytes);
  if (raw instanceof Response) {
    return raw;
  }
  if (raw.byteLength === 0) {
    return jsonBodyError("Invalid JSON body", 400);
  }
  try {
    const parsed = JSON.parse(new TextDecoder().decode(raw)) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return jsonBodyError("Invalid JSON body", 400);
    }
    return parsed as Record<string, unknown>;
  } catch {
    return jsonBodyError("Invalid JSON body", 400);
  }
}
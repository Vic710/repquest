const SK_PATTERN = /\bsk_[a-zA-Z0-9_-]{8,}\b/gi;
const API_KEY_PATTERN = /(?:api[_-]?subscription[_-]?key|SARVAM_API_KEY)[^\s]*/gi;
const STACK_PATTERN = /\s+at\s+.+\(.+\)/;
const PATH_PATTERN = /(?:\/agent\/|\/home\/|\/tmp\/|\/var\/|\/opt\/)[^\s'"]+/g;

export function sanitizeErrorForClient(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "Request failed";
  if (STACK_PATTERN.test(trimmed) || trimmed.includes("node_modules")) {
    return "Unexpected server error";
  }
  let out = trimmed.replace(SK_PATTERN, "[redacted]");
  out = out.replace(API_KEY_PATTERN, "[redacted]");
  out = out.replace(PATH_PATTERN, "[path]");
  if (out.length > 240) {
    return `${out.slice(0, 240)}…`;
  }
  return out;
}

export function apiErrorResponse(message: string, status: number): Response {
  return Response.json({ error: sanitizeErrorForClient(message) }, { status });
}

export function safeUnexpectedErrorResponse(): Response {
  return Response.json({ error: "Unexpected server error" }, { status: 500 });
}
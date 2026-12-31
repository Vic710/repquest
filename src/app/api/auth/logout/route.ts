import { deleteSessionToken } from "@/lib/auth/store";
import { readCookie, SESSION_COOKIE_NAME, sessionClearCookieHeader } from "@/lib/auth/sessionCookie";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const token = readCookie(request, SESSION_COOKIE_NAME);
  if (token) deleteSessionToken(token);
  return Response.json(
    { ok: true },
    { headers: { "Set-Cookie": sessionClearCookieHeader(), "Cache-Control": "private, no-store" } },
  );
}

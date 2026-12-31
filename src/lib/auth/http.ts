import { parseGuestCookie } from "@/lib/guestSession";
import { migrateGuestDataToUser } from "@/lib/guestMigration";
import { createSession, type AuthUser } from "@/lib/auth/store";
import { sessionSetCookieHeader } from "@/lib/auth/sessionCookie";

export function publicUser(user: AuthUser) {
  return {
    id: user.id,
    email: user.email,
    emailVerified: user.emailVerified,
    displayName: user.displayName,
    googleLinked: user.googleLinked,
  };
}

export function signedInResponse(request: Request, user: AuthUser, body: Record<string, unknown>): Response {
  const guest = parseGuestCookie(request);
  if (guest.valid) {
    migrateGuestDataToUser(guest.athleteId, user.id);
  }
  const token = createSession(user.id);
  return Response.json(body, {
    headers: {
      "Set-Cookie": sessionSetCookieHeader(token),
      "Cache-Control": "private, no-store",
    },
  });
}

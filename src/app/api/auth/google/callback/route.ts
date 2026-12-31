import { appBaseUrl } from "@/lib/auth/email";
import { publicUser, signedInResponse } from "@/lib/auth/http";
import { createGoogleUser } from "@/lib/auth/store";
import { clearCookie, OAUTH_STATE_COOKIE, readCookie } from "@/lib/auth/sessionCookie";
import { normalizeEmail } from "@/lib/auth/password";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const expected = readCookie(request, OAUTH_STATE_COOKIE);
  const fail = `${appBaseUrl()}/signin?google=failed`;
  if (!code || !state || !expected || state !== expected) {
    return Response.redirect(fail, 302);
  }
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    return Response.redirect(fail, 302);
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${appBaseUrl()}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenResponse.ok) return Response.redirect(fail, 302);
  const tokens = (await tokenResponse.json()) as { access_token?: string };
  if (!tokens.access_token) return Response.redirect(fail, 302);

  const profileResponse = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  if (!profileResponse.ok) return Response.redirect(fail, 302);
  const profile = (await profileResponse.json()) as {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };
  const email = normalizeEmail(profile.email);
  if (!profile.sub || !email || profile.email_verified === false) {
    return Response.redirect(fail, 302);
  }

  const user = createGoogleUser({
    email,
    googleSub: profile.sub,
    displayName: profile.name?.trim() || "Athlete",
  });
  const signedIn = signedInResponse(request, user, { user: publicUser(user) });
  const headers = new Headers();
  const sessionCookie = signedIn.headers.get("Set-Cookie");
  if (sessionCookie) headers.append("Set-Cookie", sessionCookie);
  headers.append("Set-Cookie", clearCookie(OAUTH_STATE_COOKIE));
  headers.set("Location", `${appBaseUrl()}/`);
  return new Response(null, { status: 302, headers });
}

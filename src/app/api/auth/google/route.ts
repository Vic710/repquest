import { randomBytes } from "node:crypto";
import { appBaseUrl } from "@/lib/auth/email";
import { OAUTH_STATE_COOKIE, shortLivedCookie } from "@/lib/auth/sessionCookie";

export const dynamic = "force-dynamic";

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    return Response.json({ error: "Google sign-in is not configured." }, { status: 503 });
  }
  const state = randomBytes(16).toString("hex");
  const redirectUri = `${appBaseUrl()}/api/auth/google/callback`;
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: {
      Location: url.toString(),
      "Set-Cookie": shortLivedCookie(OAUTH_STATE_COOKIE, state, 600),
    },
  });
}

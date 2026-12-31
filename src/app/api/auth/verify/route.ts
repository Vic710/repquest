import { consumeAuthToken, findUserById, markEmailVerified } from "@/lib/auth/store";
import { appBaseUrl } from "@/lib/auth/email";
import { publicUser, signedInResponse } from "@/lib/auth/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const userId = consumeAuthToken(token, "verify");
  if (!userId) {
    return Response.redirect(`${appBaseUrl()}/signin?verify=invalid`, 302);
  }
  markEmailVerified(userId);
  const user = findUserById(userId);
  if (!user) {
    return Response.redirect(`${appBaseUrl()}/signin?verify=invalid`, 302);
  }
  const response = signedInResponse(request, user, { user: publicUser(user) });
  const headers = new Headers(response.headers);
  headers.set("Location", `${appBaseUrl()}/?verified=1`);
  return new Response(null, { status: 302, headers });
}

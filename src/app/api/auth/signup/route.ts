import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { normalizeEmail, passwordIssue } from "@/lib/auth/password";
import { appBaseUrl, canSendAuthEmail, sendAuthEmail, shouldAutoVerifyEmail } from "@/lib/auth/email";
import { publicUser, signedInResponse } from "@/lib/auth/http";
import { createAuthToken, createEmailUser, findUserByEmail } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJsonObjectBody(request, 4_096);
  if (body instanceof Response) return body;
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const displayName =
    typeof body.displayName === "string" && body.displayName.trim()
      ? body.displayName.trim().slice(0, 40)
      : "Athlete";
  if (!email) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  const issue = passwordIssue(password);
  if (issue) return Response.json({ error: issue }, { status: 400 });
  if (findUserByEmail(email)) {
    return Response.json({ error: "An account with that email already exists." }, { status: 409 });
  }

  const autoVerify = shouldAutoVerifyEmail();
  const user = createEmailUser({ email, password, displayName, emailVerified: autoVerify });
  if (!autoVerify) {
    const token = createAuthToken(user.id, "verify", 24 * 60 * 60 * 1000);
    const link = `${appBaseUrl()}/api/auth/verify?token=${encodeURIComponent(token)}`;
    if (canSendAuthEmail()) {
      await sendAuthEmail({
        to: email,
        subject: "Verify your RepQuest email",
        text: `Confirm your email: ${link}`,
      });
    }
    return Response.json({
      needsVerification: true,
      user: publicUser(user),
    });
  }

  return signedInResponse(request, user, { user: publicUser(user), needsVerification: false });
}

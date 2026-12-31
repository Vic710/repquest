import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { normalizeEmail } from "@/lib/auth/password";
import { appBaseUrl, canSendAuthEmail, sendAuthEmail } from "@/lib/auth/email";
import { createAuthToken, findUserByEmail } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJsonObjectBody(request, 2_048);
  if (body instanceof Response) return body;
  const email = normalizeEmail(body.email);
  if (!email) return Response.json({ error: "Enter a valid email." }, { status: 400 });
  const user = findUserByEmail(email);
  if (user) {
    const token = createAuthToken(user.id, "reset", 60 * 60 * 1000);
    const link = `${appBaseUrl()}/reset?token=${encodeURIComponent(token)}`;
    if (canSendAuthEmail()) {
      await sendAuthEmail({
        to: email,
        subject: "Reset your RepQuest password",
        text: `Reset your password: ${link}`,
      });
    }
  }
  return Response.json({ ok: true });
}

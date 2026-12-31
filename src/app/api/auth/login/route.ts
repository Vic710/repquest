import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { normalizeEmail, verifyPassword } from "@/lib/auth/password";
import { publicUser, signedInResponse } from "@/lib/auth/http";
import { findUserByEmail } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJsonObjectBody(request, 4_096);
  if (body instanceof Response) return body;
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) {
    return Response.json({ error: "Email and password are required." }, { status: 400 });
  }
  const user = findUserByEmail(email);
  if (!user?.passwordHash || !verifyPassword(password, user.passwordHash)) {
    return Response.json({ error: "Email or password is incorrect." }, { status: 401 });
  }
  if (!user.emailVerified) {
    return Response.json({ error: "Verify your email before signing in.", needsVerification: true }, { status: 403 });
  }
  return signedInResponse(request, user, { user: publicUser(user) });
}

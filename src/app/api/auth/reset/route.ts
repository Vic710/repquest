import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { passwordIssue } from "@/lib/auth/password";
import { consumeAuthToken, markEmailVerified, updatePassword } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await readJsonObjectBody(request, 4_096);
  if (body instanceof Response) return body;
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  const issue = passwordIssue(password);
  if (issue) return Response.json({ error: issue }, { status: 400 });
  const userId = consumeAuthToken(token, "reset");
  if (!userId) return Response.json({ error: "That reset link is invalid or expired." }, { status: 400 });
  updatePassword(userId, password);
  markEmailVerified(userId);
  return Response.json({ ok: true });
}

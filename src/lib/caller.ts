import { requireIdentity } from "../../cursor/identity";

export async function requireSignedInCaller(
  request: Request,
): Promise<Response | null> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) {
    return identity;
  }

  if (process.env.NODE_ENV === "production" && identity.verified !== true) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  return null;
}

import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { sessionUserIdFromRequest } from "@/lib/caller";
import { findUserById } from "@/lib/auth/store";
import { isPlanInterval } from "@/lib/pricing";
import { getPaymentProvider } from "@/lib/payments/provider";
import { upsertSubscription } from "@/lib/subscriptionStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = sessionUserIdFromRequest(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const user = findUserById(userId);
  if (!user?.emailVerified) return Response.json({ error: "email_unverified" }, { status: 403 });

  const body = await readJsonObjectBody(request, 2_048);
  if (body instanceof Response) return body;
  if (!isPlanInterval(body.interval)) {
    return Response.json({ error: "Choose monthly or yearly." }, { status: 400 });
  }

  const provider = getPaymentProvider();
  if (!provider.isConfigured()) {
    return Response.json(
      { error: "Payments are not configured yet.", provider: provider.id },
      { status: 503 },
    );
  }

  try {
    const checkout = await provider.createCheckout({
      userId,
      email: user.email,
      interval: body.interval,
    });
    upsertSubscription({
      userId,
      provider: provider.id,
      providerSubscriptionId: checkout.subscriptionId,
      planInterval: body.interval,
      status: "pending",
      trialEndsAt: null,
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    });
    return Response.json({ checkout });
  } catch {
    return Response.json({ error: "Could not start checkout." }, { status: 502 });
  }
}

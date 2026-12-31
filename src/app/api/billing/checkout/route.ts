import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { sessionUserIdFromRequest } from "@/lib/caller";
import { findUserById } from "@/lib/auth/store";
import { isPlanInterval } from "@/lib/pricing";
import { getPaymentProvider } from "@/lib/payments/provider";
import { upsertSubscription } from "@/lib/subscriptionStore";
import { recordBillingOrder } from "@/lib/payments/billingOrders";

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
    if (checkout.mode === "order" && checkout.orderId) {
      recordBillingOrder({
        orderId: checkout.orderId,
        userId,
        provider: provider.id,
        planInterval: body.interval,
        amountPaise: checkout.amountPaise,
        currency: checkout.currency,
      });
    } else {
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
    }
    return Response.json({ checkout });
  } catch {
    return Response.json({ error: "Could not start checkout." }, { status: 502 });
  }
}

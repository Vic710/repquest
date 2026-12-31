import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { sessionUserIdFromRequest } from "@/lib/caller";
import { findUserById } from "@/lib/auth/store";
import { getPublicPricing, isPassKind } from "@/lib/pricing";
import { razorpayBillingMode } from "@/lib/payments/razorpay";
import { hasUsedIntroOffer } from "@/lib/payments/billingOrders";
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
  if (!isPassKind(body.interval)) {
    return Response.json({ error: "Choose a pass." }, { status: 400 });
  }
  const kind = body.interval;

  const provider = getPaymentProvider();
  if (kind === "intro") {
    const intro = getPublicPricing().intro;
    const ordersMode = provider.id !== "razorpay" || razorpayBillingMode() === "orders";
    if (!intro.enabled || !ordersMode) {
      return Response.json({ error: "The starter offer is not available." }, { status: 400 });
    }
    if (hasUsedIntroOffer(userId)) {
      return Response.json(
        { error: "You have already used the starter offer. Choose a monthly or yearly pass.", code: "intro_used" },
        { status: 409 },
      );
    }
  }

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
      interval: kind,
    });
    if (checkout.mode === "order" && checkout.orderId) {
      recordBillingOrder({
        orderId: checkout.orderId,
        userId,
        provider: provider.id,
        planInterval: kind,
        amountPaise: checkout.amountPaise,
        currency: checkout.currency,
      });
    } else {
      upsertSubscription({
        userId,
        provider: provider.id,
        providerSubscriptionId: checkout.subscriptionId,
        planInterval: kind === "yearly" ? "yearly" : "monthly",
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

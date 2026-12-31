import { sessionUserIdFromRequest } from "@/lib/caller";
import { getPaymentProvider } from "@/lib/payments/provider";
import { getSubscription, upsertSubscription } from "@/lib/subscriptionStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = sessionUserIdFromRequest(request);
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const current = getSubscription(userId);
  if (!current?.providerSubscriptionId) {
    return Response.json({ error: "No subscription to cancel." }, { status: 400 });
  }
  // One-time passes (Razorpay order ids) never renew, so there is nothing to cancel at the provider.
  const oneTimePass = current.providerSubscriptionId.startsWith("order_");
  if (!oneTimePass) {
    const provider = getPaymentProvider();
    try {
      await provider.cancelSubscription(current.providerSubscriptionId);
    } catch {
      return Response.json({ error: "Could not cancel right now." }, { status: 502 });
    }
  }
  upsertSubscription({
    ...current,
    status: "cancelled",
    cancelAtPeriodEnd: true,
  });
  return Response.json({ ok: true, accessUntil: current.currentPeriodEnd });
}

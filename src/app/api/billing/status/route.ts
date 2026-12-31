import { sessionUserIdFromRequest } from "@/lib/caller";
import { getPublicPricing } from "@/lib/pricing";
import { getPaymentProvider } from "@/lib/payments/provider";
import { razorpayBillingMode } from "@/lib/payments/razorpay";
import { getSubscription, subscriptionAllowsAccess } from "@/lib/subscriptionStore";
import { hasUsedIntroOffer } from "@/lib/payments/billingOrders";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = sessionUserIdFromRequest(request);
  const subscription = userId ? getSubscription(userId) : null;
  const provider = getPaymentProvider();
  const billingMode =
    provider.id === "razorpay" ? razorpayBillingMode() : "subscription";
  const pricing = getPublicPricing();
  const introAvailable =
    billingMode === "orders" && pricing.intro.enabled && !(userId && hasUsedIntroOffer(userId));
  return Response.json({
    signedIn: Boolean(userId),
    premium: subscriptionAllowsAccess(subscription),
    subscription,
    pricing,
    introAvailable,
    provider: provider.id,
    billingMode,
    checkoutReady: provider.isConfigured(),
  });
}

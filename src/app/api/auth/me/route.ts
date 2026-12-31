import { sessionUserIdFromRequest } from "@/lib/caller";
import { publicUser } from "@/lib/auth/http";
import { findUserById } from "@/lib/auth/store";
import { isGuestDemoEnabled, isReleaseMode } from "@/lib/releaseFlags";
import { getPublicPricing } from "@/lib/pricing";
import { getSubscription, subscriptionAllowsAccess } from "@/lib/subscriptionStore";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = sessionUserIdFromRequest(request);
  const user = userId ? findUserById(userId) : null;
  const subscription = user ? getSubscription(user.id) : null;
  return Response.json(
    {
      releaseMode: isReleaseMode(),
      guestDemo: isGuestDemoEnabled(),
      user: user ? publicUser(user) : null,
      subscription,
      premium: user ? subscriptionAllowsAccess(subscription) : false,
      pricing: getPublicPricing(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

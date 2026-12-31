import { hmacSha256Hex, safeEqualHex } from "@/lib/payments/signature";
import type { PaymentProvider } from "@/lib/payments/types";

function configured(): boolean {
  return Boolean(
    process.env.LEMONSQUEEZY_API_KEY?.trim() &&
      process.env.LEMONSQUEEZY_VARIANT_MONTHLY?.trim() &&
      process.env.LEMONSQUEEZY_VARIANT_YEARLY?.trim(),
  );
}

export const lemonSqueezyProvider: PaymentProvider = {
  id: "lemonsqueezy",
  isConfigured: configured,
  async createCheckout() {
    throw new Error("Lemon Squeezy checkout is not enabled. Use Razorpay for this release.");
  },
  verifyWebhook(rawBody, headers) {
    const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET?.trim() ?? "";
    const signature = headers.get("x-signature") ?? "";
    if (!secret || !signature) return false;
    return safeEqualHex(hmacSha256Hex(secret, rawBody), signature.trim());
  },
  parseWebhook(rawBody) {
    const payload = JSON.parse(rawBody) as {
      meta?: { event_name?: string; custom_data?: { userId?: string } };
      data?: { id?: string; attributes?: { status?: string } };
    };
    return {
      eventId: payload.data?.id ?? "",
      eventType: payload.meta?.event_name ?? "unknown",
      subscriptionId: payload.data?.id ?? null,
      status: payload.data?.attributes?.status ?? null,
      userId: payload.meta?.custom_data?.userId ?? null,
    };
  },
  async cancelSubscription() {
    throw new Error("Lemon Squeezy cancel is not enabled");
  },
};

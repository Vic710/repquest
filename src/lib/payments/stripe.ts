import { createHmac } from "node:crypto";
import { safeEqualHex } from "@/lib/payments/signature";
import type { PaymentProvider } from "@/lib/payments/types";

function configured(): boolean {
  return Boolean(
    process.env.STRIPE_SECRET_KEY?.trim() &&
      process.env.STRIPE_PRICE_MONTHLY?.trim() &&
      process.env.STRIPE_PRICE_YEARLY?.trim(),
  );
}

/** Swap-in adapter. Checkout stays closed until Stripe keys and price ids are set. */
export const stripeProvider: PaymentProvider = {
  id: "stripe",
  isConfigured: configured,
  async createCheckout() {
    throw new Error("Stripe checkout is not enabled. Set PAYMENT_PROVIDER=razorpay or finish the Stripe adapter keys.");
  },
  verifyWebhook(rawBody, headers) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
    const header = headers.get("stripe-signature") ?? "";
    const parts = Object.fromEntries(
      header.split(",").map((piece) => {
        const [key, ...rest] = piece.split("=");
        return [key?.trim() ?? "", rest.join("=")];
      }),
    );
    const timestamp = parts.t ?? "";
    const signature = parts.v1 ?? "";
    if (!secret || !timestamp || !signature) return false;
    const expected = createHmac("sha256", secret).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
    return safeEqualHex(expected, signature);
  },
  parseWebhook(rawBody) {
    const payload = JSON.parse(rawBody) as {
      id?: string;
      type?: string;
      data?: { object?: { id?: string; status?: string; metadata?: { userId?: string } } };
    };
    return {
      eventId: payload.id ?? "",
      eventType: payload.type ?? "unknown",
      subscriptionId: payload.data?.object?.id ?? null,
      status: payload.data?.object?.status ?? null,
      userId: payload.data?.object?.metadata?.userId ?? null,
    };
  },
  async cancelSubscription() {
    throw new Error("Stripe cancel is not enabled");
  },
};

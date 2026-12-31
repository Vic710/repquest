import { getPublicPricing, type PlanInterval } from "@/lib/pricing";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/signature";
import type { CheckoutSession, PaymentProvider } from "@/lib/payments/types";

function keyId(): string {
  return process.env.RAZORPAY_KEY_ID?.trim() ?? "";
}

function keySecret(): string {
  return process.env.RAZORPAY_KEY_SECRET?.trim() ?? "";
}

function planId(interval: PlanInterval): string {
  return interval === "yearly"
    ? process.env.RAZORPAY_PLAN_YEARLY?.trim() ?? ""
    : process.env.RAZORPAY_PLAN_MONTHLY?.trim() ?? "";
}

function authHeader(): string {
  return `Basic ${Buffer.from(`${keyId()}:${keySecret()}`).toString("base64")}`;
}

export const razorpayProvider: PaymentProvider = {
  id: "razorpay",
  isConfigured() {
    return Boolean(keyId() && keySecret() && planId("monthly") && planId("yearly"));
  },
  async createCheckout({ userId, email, interval }) {
    if (!this.isConfigured()) {
      throw new Error("Razorpay is not configured");
    }
    const pricing = getPublicPricing();
    const trialDays = pricing.trialDays;
    const startAt =
      trialDays > 0 ? Math.floor(Date.now() / 1000) + trialDays * 24 * 60 * 60 : undefined;
    const response = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: authHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: planId(interval),
        total_count: interval === "yearly" ? 10 : 120,
        customer_notify: 1,
        start_at: startAt,
        notes: { userId, email, interval },
      }),
    });
    if (!response.ok) {
      throw new Error("Could not start Razorpay checkout");
    }
    const data = (await response.json()) as { id?: string };
    if (!data.id) throw new Error("Razorpay did not return a subscription");
    const session: CheckoutSession = {
      provider: "razorpay",
      keyId: keyId(),
      subscriptionId: data.id,
      amountPaise: interval === "yearly" ? pricing.yearlyPaise : pricing.monthlyPaise,
      currency: pricing.currency,
      name: "RepQuest",
      description: interval === "yearly" ? "Yearly plan" : "Monthly plan",
    };
    return session;
  },
  verifyWebhook(rawBody, headers) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() ?? "";
    const signature = headers.get("x-razorpay-signature") ?? "";
    return verifyRazorpayWebhookSignature(rawBody, signature, secret);
  },
  parseWebhook(rawBody) {
    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        subscription?: { entity?: { id?: string; status?: string; notes?: { userId?: string } } };
      };
    };
    const entity = payload.payload?.subscription?.entity;
    return {
      eventId: "",
      eventType: payload.event ?? "unknown",
      subscriptionId: entity?.id ?? null,
      status: entity?.status ?? null,
      userId: entity?.notes?.userId ?? null,
    };
  },
  async cancelSubscription(subscriptionId) {
    const response = await fetch(
      `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
      {
        method: "POST",
        headers: {
          Authorization: authHeader(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ cancel_at_cycle_end: 1 }),
      },
    );
    if (!response.ok) {
      throw new Error("Could not cancel subscription");
    }
  },
};

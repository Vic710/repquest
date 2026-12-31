import { getPublicPricing, type PassKind, type PlanInterval } from "@/lib/pricing";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/signature";
import type { CheckoutSession, PaymentProvider } from "@/lib/payments/types";

export type RazorpayBillingMode = "orders" | "subscriptions";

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

/**
 * One-time Orders checkout is the default because Razorpay Subscriptions
 * only activates after KYC. Set RAZORPAY_BILLING_MODE=subscriptions to switch
 * to auto-renewing plans once they are available.
 */
export function razorpayBillingMode(): RazorpayBillingMode {
  return process.env.RAZORPAY_BILLING_MODE?.trim().toLowerCase() === "subscriptions"
    ? "subscriptions"
    : "orders";
}

export interface RazorpayPaymentEntity {
  id: string;
  order_id: string | null;
  status: string;
  amount: number;
  currency: string;
  notes?: Record<string, string> | unknown[] | null;
}

export interface RazorpayOrderEntity {
  id: string;
  amount: number;
  currency: string;
  status: string;
  notes?: Record<string, string> | unknown[] | null;
}

export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPaymentEntity | null> {
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader() },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return (await response.json()) as RazorpayPaymentEntity;
}

export async function fetchRazorpayOrder(orderId: string): Promise<RazorpayOrderEntity | null> {
  const response = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: authHeader() },
    cache: "no-store",
  });
  if (!response.ok) return null;
  return (await response.json()) as RazorpayOrderEntity;
}

async function createOrderCheckout(options: {
  userId: string;
  email: string;
  interval: PassKind;
}): Promise<CheckoutSession> {
  const pricing = getPublicPricing();
  const amountPaise =
    options.interval === "yearly"
      ? pricing.yearlyPaise
      : options.interval === "intro"
        ? pricing.intro.pricePaise
        : pricing.monthlyPaise;
  const response = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: authHeader(), "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: amountPaise,
      currency: pricing.currency,
      receipt: `rq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      notes: { userId: options.userId, email: options.email, interval: options.interval, kind: options.interval === "intro" ? "intro_pass" : "pass" },
    }),
  });
  if (!response.ok) {
    throw new Error("Could not create Razorpay order");
  }
  const data = (await response.json()) as { id?: string; amount?: number };
  if (!data.id) throw new Error("Razorpay did not return an order");
  return {
    provider: "razorpay",
    mode: "order",
    keyId: keyId(),
    subscriptionId: null,
    orderId: data.id,
    amountPaise: typeof data.amount === "number" ? data.amount : amountPaise,
    currency: pricing.currency,
    name: "RepQuest",
    description:
      options.interval === "yearly"
        ? "Yearly pass"
        : options.interval === "intro"
          ? `${pricing.intro.days}-day starter pass`
          : "Monthly pass",
    interval: options.interval,
    prefillEmail: options.email,
  };
}

async function createSubscriptionCheckout(options: {
  userId: string;
  email: string;
  interval: PlanInterval;
}): Promise<CheckoutSession> {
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
      plan_id: planId(options.interval),
      total_count: options.interval === "yearly" ? 10 : 120,
      customer_notify: 1,
      start_at: startAt,
      notes: { userId: options.userId, email: options.email, interval: options.interval },
    }),
  });
  if (!response.ok) {
    throw new Error("Could not start Razorpay checkout");
  }
  const data = (await response.json()) as { id?: string };
  if (!data.id) throw new Error("Razorpay did not return a subscription");
  return {
    provider: "razorpay",
    mode: "subscription",
    keyId: keyId(),
    subscriptionId: data.id,
    orderId: null,
    amountPaise: options.interval === "yearly" ? pricing.yearlyPaise : pricing.monthlyPaise,
    currency: pricing.currency,
    name: "RepQuest",
    description: options.interval === "yearly" ? "Yearly plan" : "Monthly plan",
    interval: options.interval,
    prefillEmail: options.email,
  };
}

export const razorpayProvider: PaymentProvider = {
  id: "razorpay",
  isConfigured() {
    if (!keyId() || !keySecret()) return false;
    if (razorpayBillingMode() === "subscriptions") {
      return Boolean(planId("monthly") && planId("yearly"));
    }
    return true;
  },
  async createCheckout(options) {
    if (!this.isConfigured()) {
      throw new Error("Razorpay is not configured");
    }
    if (razorpayBillingMode() === "subscriptions") {
      if (options.interval === "intro") throw new Error("The starter offer is only sold as a one-time order");
      return createSubscriptionCheckout({ ...options, interval: options.interval });
    }
    return createOrderCheckout(options);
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

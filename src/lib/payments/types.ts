import type { PlanInterval } from "@/lib/pricing";

export type CheckoutMode = "order" | "subscription";

export interface CheckoutSession {
  provider: string;
  /** "order" for a one-time pass, "subscription" for auto-renewing plans. */
  mode: CheckoutMode;
  keyId: string;
  /** Present when mode is "subscription". */
  subscriptionId: string | null;
  /** Present when mode is "order". */
  orderId: string | null;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
  interval: PlanInterval;
  prefillEmail?: string;
}

export interface PaymentProvider {
  id: string;
  isConfigured(): boolean;
  createCheckout(options: {
    userId: string;
    email: string;
    interval: PlanInterval;
  }): Promise<CheckoutSession>;
  verifyWebhook(rawBody: string, headers: Headers): boolean;
  parseWebhook(rawBody: string): {
    eventId: string;
    eventType: string;
    subscriptionId: string | null;
    status: string | null;
    userId: string | null;
  };
  cancelSubscription(subscriptionId: string): Promise<void>;
}

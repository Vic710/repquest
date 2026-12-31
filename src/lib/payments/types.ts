import type { PlanInterval } from "@/lib/pricing";

export interface CheckoutSession {
  provider: string;
  keyId: string;
  subscriptionId: string;
  amountPaise: number;
  currency: string;
  name: string;
  description: string;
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

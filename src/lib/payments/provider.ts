import { lemonSqueezyProvider } from "@/lib/payments/lemonSqueezy";
import { razorpayProvider } from "@/lib/payments/razorpay";
import { stripeProvider } from "@/lib/payments/stripe";
import type { PaymentProvider } from "@/lib/payments/types";

export function getPaymentProvider(): PaymentProvider {
  const id = process.env.PAYMENT_PROVIDER?.trim().toLowerCase() || "razorpay";
  if (id === "stripe") return stripeProvider;
  if (id === "lemonsqueezy") return lemonSqueezyProvider;
  return razorpayProvider;
}

export function mapProviderStatus(status: string | null): "trialing" | "active" | "pending" | "halted" | "cancelled" | "completed" | null {
  if (!status) return null;
  const value = status.toLowerCase();
  if (value === "authenticated" || value === "active" || value === "charged") return "active";
  if (value === "trialing" || value === "created") return "trialing";
  if (value === "pending") return "pending";
  if (value === "halted") return "halted";
  if (value === "cancelled" || value === "canceled") return "cancelled";
  if (value === "completed" || value === "expired") return "completed";
  return null;
}

import { createHmac, timingSafeEqual } from "node:crypto";

export function hmacSha256Hex(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload, "utf8").digest("hex");
}

export function safeEqualHex(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Razorpay webhook signature: HMAC SHA256 of the raw body, hex digest. */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string,
): boolean {
  if (!rawBody || !signature || !secret) return false;
  return safeEqualHex(hmacSha256Hex(secret, rawBody), signature.trim());
}

/**
 * Razorpay subscription checkout signature: HMAC SHA256 of
 * payment_id + "|" + subscription_id with the key secret.
 */
export function verifyRazorpayPaymentSignature(options: {
  orderOrSubscriptionId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  if (!options.orderOrSubscriptionId || !options.paymentId || !options.signature || !options.secret) {
    return false;
  }
  const payload = `${options.paymentId}|${options.orderOrSubscriptionId}`;
  return safeEqualHex(hmacSha256Hex(options.secret, payload), options.signature.trim());
}

/**
 * Razorpay Orders checkout signature: HMAC SHA256 of
 * order_id + "|" + payment_id with the key secret.
 */
export function verifyRazorpayOrderSignature(options: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret: string;
}): boolean {
  if (!options.orderId || !options.paymentId || !options.signature || !options.secret) return false;
  const payload = `${options.orderId}|${options.paymentId}`;
  return safeEqualHex(hmacSha256Hex(options.secret, payload), options.signature.trim());
}

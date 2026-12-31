import { describe, expect, it } from "vitest";
import { hmacSha256Hex, verifyRazorpayWebhookSignature } from "@/lib/payments/signature";
import { razorpayProvider } from "@/lib/payments/razorpay";

describe("webhook verification", () => {
  it("accepts a matching Razorpay signature and rejects a bad one", () => {
    const body = '{"event":"subscription.activated"}';
    const secret = "whsec_test";
    const signature = hmacSha256Hex(secret, body);
    expect(verifyRazorpayWebhookSignature(body, signature, secret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body, "deadbeef", secret)).toBe(false);
  });

  it("reads the Razorpay signature header", () => {
    const previous = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test";
    const body = '{"event":"subscription.charged"}';
    const headers = new Headers({
      "x-razorpay-signature": hmacSha256Hex("whsec_test", body),
    });
    expect(razorpayProvider.verifyWebhook(body, headers)).toBe(true);
    expect(razorpayProvider.verifyWebhook(body, new Headers({ "x-razorpay-signature": "nope" }))).toBe(false);
    if (previous) process.env.RAZORPAY_WEBHOOK_SECRET = previous;
    else delete process.env.RAZORPAY_WEBHOOK_SECRET;
  });
});

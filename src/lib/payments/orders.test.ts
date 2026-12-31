import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as checkout } from "@/app/api/billing/checkout/route";
import { POST as confirm } from "@/app/api/billing/confirm/route";
import { POST as webhook } from "@/app/api/billing/webhook/route";
import { GET as status } from "@/app/api/billing/status/route";
import { resetDbForTests } from "@/lib/db";
import {
  hmacSha256Hex,
  verifyRazorpayOrderSignature,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/signature";
import { getSubscription, subscriptionAllowsAccess, upsertSubscription } from "@/lib/subscriptionStore";
import { getBillingOrder, grantPassForPaidOrder, recordBillingOrder } from "@/lib/payments/billingOrders";
import { razorpayProvider } from "@/lib/payments/razorpay";

let dataDir = "";
const KEY_SECRET = "test_key_secret";
const WEBHOOK_SECRET = "whsec_orders_test";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-orders-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
  vi.stubEnv("REPQUEST_RELEASE_MODE", "1");
  vi.stubEnv("REPQUEST_GUEST_DEMO", "0");
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_unit");
  vi.stubEnv("RAZORPAY_KEY_SECRET", KEY_SECRET);
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", WEBHOOK_SECRET);
  vi.stubEnv("RAZORPAY_BILLING_MODE", "");
  vi.stubEnv("PAYMENT_PROVIDER", "razorpay");
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

function cookieFrom(response: Response): string {
  return (response.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

async function signedInUser(email: string): Promise<{ cookie: string; userId: string }> {
  const created = await signup(
    new Request("http://localhost/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "password1", displayName: "Test" }),
    }),
  );
  expect(created.status).toBe(200);
  const data = (await created.json()) as { user: { id: string } };
  return { cookie: cookieFrom(created), userId: data.user.id };
}

function stubRazorpay(options: { orderId: string; payment?: Record<string, unknown> | null }) {
  const fetchMock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url === "https://api.razorpay.com/v1/orders" && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as { amount: number; currency: string };
      return Response.json({ id: options.orderId, amount: body.amount, currency: body.currency, status: "created" });
    }
    if (url.startsWith("https://api.razorpay.com/v1/payments/")) {
      if (!options.payment) return Response.json({ error: "not found" }, { status: 404 });
      return Response.json(options.payment);
    }
    return Response.json({ error: "unexpected" }, { status: 500 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

async function createOrder(cookie: string, interval: "monthly" | "yearly") {
  const response = await checkout(
    new Request("http://localhost/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ interval }),
    }),
  );
  return { response, data: (await response.json()) as { checkout?: { mode: string; orderId: string; amountPaise: number } } };
}

function confirmRequest(cookie: string, body: Record<string, string>) {
  return confirm(
    new Request("http://localhost/api/billing/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    }),
  );
}

describe("Razorpay signature verification", () => {
  it("verifies an order signature as HMAC of order_id|payment_id", () => {
    const signature = hmacSha256Hex(KEY_SECRET, "order_abc|pay_123");
    expect(verifyRazorpayOrderSignature({ orderId: "order_abc", paymentId: "pay_123", signature, secret: KEY_SECRET })).toBe(true);
  });

  it("rejects a tampered order signature, wrong secret, and empty fields", () => {
    const signature = hmacSha256Hex(KEY_SECRET, "order_abc|pay_123");
    expect(verifyRazorpayOrderSignature({ orderId: "order_abc", paymentId: "pay_999", signature, secret: KEY_SECRET })).toBe(false);
    expect(verifyRazorpayOrderSignature({ orderId: "order_abc", paymentId: "pay_123", signature, secret: "other" })).toBe(false);
    expect(verifyRazorpayOrderSignature({ orderId: "order_abc", paymentId: "pay_123", signature: "", secret: KEY_SECRET })).toBe(false);
  });

  it("does not accept the subscription signature order (payment_id|id) for orders", () => {
    const subscriptionStyle = hmacSha256Hex(KEY_SECRET, "pay_123|order_abc");
    expect(verifyRazorpayOrderSignature({ orderId: "order_abc", paymentId: "pay_123", signature: subscriptionStyle, secret: KEY_SECRET })).toBe(false);
    expect(verifyRazorpayPaymentSignature({ orderOrSubscriptionId: "sub_1", paymentId: "pay_123", signature: hmacSha256Hex(KEY_SECRET, "pay_123|sub_1"), secret: KEY_SECRET })).toBe(true);
  });

  it("verifies webhook signatures over the raw body", () => {
    const body = '{"event":"payment.captured"}';
    expect(verifyRazorpayWebhookSignature(body, hmacSha256Hex(WEBHOOK_SECRET, body), WEBHOOK_SECRET)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body + " ", hmacSha256Hex(WEBHOOK_SECRET, body), WEBHOOK_SECRET)).toBe(false);
    expect(verifyRazorpayWebhookSignature(body, hmacSha256Hex("wrong", body), WEBHOOK_SECRET)).toBe(false);
    expect(verifyRazorpayWebhookSignature(body, hmacSha256Hex(WEBHOOK_SECRET, body), "")).toBe(false);
  });
});

describe("billing mode", () => {
  it("uses one-time orders by default with only API keys", () => {
    expect(razorpayProvider.isConfigured()).toBe(true);
  });

  it("keeps the subscriptions path behind RAZORPAY_BILLING_MODE and requires plan ids", () => {
    vi.stubEnv("RAZORPAY_BILLING_MODE", "subscriptions");
    vi.stubEnv("RAZORPAY_PLAN_MONTHLY", "");
    vi.stubEnv("RAZORPAY_PLAN_YEARLY", "");
    expect(razorpayProvider.isConfigured()).toBe(false);
    vi.stubEnv("RAZORPAY_PLAN_MONTHLY", "plan_m");
    vi.stubEnv("RAZORPAY_PLAN_YEARLY", "plan_y");
    expect(razorpayProvider.isConfigured()).toBe(true);
  });
});

describe("one-time pass entitlement", () => {
  it("creates an order, confirms a signed payment, and unlocks premium until expiry", async () => {
    const { cookie, userId } = await signedInUser("test-orders-yearly@example.com");
    stubRazorpay({
      orderId: "order_yearly1",
      payment: { id: "pay_yearly1", order_id: "order_yearly1", status: "captured", amount: 199900, currency: "INR" },
    });
    const { response, data } = await createOrder(cookie, "yearly");
    expect(response.status).toBe(200);
    expect(data.checkout?.mode).toBe("order");
    expect(data.checkout?.amountPaise).toBe(199900);
    expect(getBillingOrder("order_yearly1")?.userId).toBe(userId);
    expect(getSubscription(userId)).toBeNull();

    const signature = hmacSha256Hex(KEY_SECRET, "order_yearly1|pay_yearly1");
    const confirmed = await confirmRequest(cookie, {
      razorpay_order_id: "order_yearly1",
      razorpay_payment_id: "pay_yearly1",
      razorpay_signature: signature,
    });
    expect(confirmed.status).toBe(200);
    const body = (await confirmed.json()) as { premium: boolean };
    expect(body.premium).toBe(true);

    const sub = getSubscription(userId);
    expect(sub?.status).toBe("active");
    expect(sub?.planInterval).toBe("yearly");
    const days = (Date.parse(sub!.currentPeriodEnd!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(364);
    expect(days).toBeLessThan(366);

    const st = await status(new Request("http://localhost/api/billing/status", { headers: { cookie } }));
    const stBody = (await st.json()) as { premium: boolean; billingMode: string };
    expect(stBody.premium).toBe(true);
    expect(stBody.billingMode).toBe("orders");
  });

  it("does not extend the pass when the same payment is confirmed twice", async () => {
    const { cookie, userId } = await signedInUser("test-orders-twice@example.com");
    stubRazorpay({
      orderId: "order_twice",
      payment: { id: "pay_twice", order_id: "order_twice", status: "captured", amount: 29900, currency: "INR" },
    });
    await createOrder(cookie, "monthly");
    const payload = {
      razorpay_order_id: "order_twice",
      razorpay_payment_id: "pay_twice",
      razorpay_signature: hmacSha256Hex(KEY_SECRET, "order_twice|pay_twice"),
    };
    await confirmRequest(cookie, payload);
    const firstEnd = getSubscription(userId)!.currentPeriodEnd;
    const again = await confirmRequest(cookie, payload);
    expect(again.status).toBe(200);
    expect(getSubscription(userId)!.currentPeriodEnd).toBe(firstEnd);
  });

  it("rejects a bad signature and leaves the user unpaid", async () => {
    const { cookie, userId } = await signedInUser("test-orders-bad@example.com");
    stubRazorpay({
      orderId: "order_bad",
      payment: { id: "pay_bad", order_id: "order_bad", status: "captured", amount: 199900, currency: "INR" },
    });
    await createOrder(cookie, "yearly");
    const response = await confirmRequest(cookie, {
      razorpay_order_id: "order_bad",
      razorpay_payment_id: "pay_bad",
      razorpay_signature: "deadbeef",
    });
    expect(response.status).toBe(400);
    expect(subscriptionAllowsAccess(getSubscription(userId))).toBe(false);
  });

  it("rejects a payment that Razorpay reports as failed", async () => {
    const { cookie, userId } = await signedInUser("test-orders-failed@example.com");
    stubRazorpay({
      orderId: "order_failed",
      payment: { id: "pay_failed", order_id: "order_failed", status: "failed", amount: 199900, currency: "INR" },
    });
    await createOrder(cookie, "yearly");
    const response = await confirmRequest(cookie, {
      razorpay_order_id: "order_failed",
      razorpay_payment_id: "pay_failed",
      razorpay_signature: hmacSha256Hex(KEY_SECRET, "order_failed|pay_failed"),
    });
    expect(response.status).toBe(402);
    expect(subscriptionAllowsAccess(getSubscription(userId))).toBe(false);
  });

  it("rejects confirming another user's order", async () => {
    const owner = await signedInUser("test-orders-owner@example.com");
    const other = await signedInUser("test-orders-other@example.com");
    stubRazorpay({
      orderId: "order_owner",
      payment: { id: "pay_owner", order_id: "order_owner", status: "captured", amount: 199900, currency: "INR" },
    });
    await createOrder(owner.cookie, "yearly");
    const response = await confirmRequest(other.cookie, {
      razorpay_order_id: "order_owner",
      razorpay_payment_id: "pay_owner",
      razorpay_signature: hmacSha256Hex(KEY_SECRET, "order_owner|pay_owner"),
    });
    expect(response.status).toBe(404);
    expect(subscriptionAllowsAccess(getSubscription(owner.userId))).toBe(false);
  });

  it("rejects an amount mismatch", async () => {
    const { cookie, userId } = await signedInUser("test-orders-amount@example.com");
    stubRazorpay({
      orderId: "order_amount",
      payment: { id: "pay_amount", order_id: "order_amount", status: "captured", amount: 100, currency: "INR" },
    });
    await createOrder(cookie, "yearly");
    const response = await confirmRequest(cookie, {
      razorpay_order_id: "order_amount",
      razorpay_payment_id: "pay_amount",
      razorpay_signature: hmacSha256Hex(KEY_SECRET, "order_amount|pay_amount"),
    });
    expect(response.status).toBe(402);
    expect(subscriptionAllowsAccess(getSubscription(userId))).toBe(false);
  });

  it("expires access once the pass end date has passed", () => {
    const past = new Date(Date.now() - 1000).toISOString();
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const base = {
      userId: "u1",
      provider: "razorpay",
      providerSubscriptionId: "order_x",
      planInterval: "monthly" as const,
      status: "active" as const,
      trialEndsAt: null,
      cancelAtPeriodEnd: true,
    };
    expect(subscriptionAllowsAccess({ ...base, currentPeriodEnd: future })).toBe(true);
    expect(subscriptionAllowsAccess({ ...base, currentPeriodEnd: past })).toBe(false);
    expect(subscriptionAllowsAccess({ ...base, currentPeriodEnd: null })).toBe(true);
  });

  it("stacks a new pass after the remaining time", () => {
    recordBillingOrder({ orderId: "order_a", userId: "stack", provider: "razorpay", planInterval: "monthly", amountPaise: 29900, currency: "INR" });
    const t0 = new Date("2027-01-01T00:00:00Z");
    grantPassForPaidOrder("order_a", "pay_a", t0);
    recordBillingOrder({ orderId: "order_b", userId: "stack", provider: "razorpay", planInterval: "monthly", amountPaise: 29900, currency: "INR" });
    grantPassForPaidOrder("order_b", "pay_b", new Date("2027-01-11T00:00:00Z"));
    expect(getSubscription("stack")!.currentPeriodEnd).toBe("2027-03-02T00:00:00.000Z");
  });
});

describe("orders webhook", () => {
  function webhookRequest(body: string, signature: string, eventId: string) {
    return webhook(
      new Request("http://localhost/api/billing/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": signature, "x-razorpay-event-id": eventId },
        body,
      }),
    );
  }

  it("rejects an order webhook with a bad signature", async () => {
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_w", order_id: "order_w" } } } });
    const response = await webhookRequest(body, "bad", "evt_bad");
    expect(response.status).toBe(400);
  });

  it("grants the pass on a signed payment.captured event, once", async () => {
    recordBillingOrder({ orderId: "order_w", userId: "webhook-user", provider: "razorpay", planInterval: "yearly", amountPaise: 199900, currency: "INR" });
    stubRazorpay({
      orderId: "order_w",
      payment: { id: "pay_w", order_id: "order_w", status: "captured", amount: 199900, currency: "INR" },
    });
    const body = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_w", order_id: "order_w" } } } });
    const sig = hmacSha256Hex(WEBHOOK_SECRET, body);
    const first = await webhookRequest(body, sig, "evt_w1");
    expect(first.status).toBe(200);
    expect(((await first.json()) as { granted: boolean }).granted).toBe(true);
    const end = getSubscription("webhook-user")!.currentPeriodEnd;
    expect(subscriptionAllowsAccess(getSubscription("webhook-user"))).toBe(true);

    const dup = await webhookRequest(body, sig, "evt_w1");
    expect(((await dup.json()) as { duplicate?: boolean }).duplicate).toBe(true);
    const second = await webhookRequest(body, sig, "evt_w2");
    expect(((await second.json()) as { alreadyPaid?: boolean }).alreadyPaid).toBe(true);
    expect(getSubscription("webhook-user")!.currentPeriodEnd).toBe(end);
  });

  it("does not grant when the captured amount does not match the order", async () => {
    recordBillingOrder({ orderId: "order_m", userId: "mismatch-user", provider: "razorpay", planInterval: "yearly", amountPaise: 199900, currency: "INR" });
    stubRazorpay({
      orderId: "order_m",
      payment: { id: "pay_m", order_id: "order_m", status: "captured", amount: 100, currency: "INR" },
    });
    const body = JSON.stringify({ event: "order.paid", payload: { payment: { entity: { id: "pay_m", order_id: "order_m" } } } });
    const response = await webhookRequest(body, hmacSha256Hex(WEBHOOK_SECRET, body), "evt_m");
    expect(response.status).toBe(200);
    expect(getSubscription("mismatch-user")).toBeNull();
  });

  it("marks the order failed on payment.failed without touching an active pass", async () => {
    recordBillingOrder({ orderId: "order_f", userId: "failed-user", provider: "razorpay", planInterval: "monthly", amountPaise: 29900, currency: "INR" });
    upsertSubscription({
      userId: "failed-user",
      provider: "razorpay",
      providerSubscriptionId: "order_prev",
      planInterval: "monthly",
      status: "active",
      trialEndsAt: null,
      currentPeriodEnd: new Date(Date.now() + 86_400_000).toISOString(),
      cancelAtPeriodEnd: true,
    });
    const body = JSON.stringify({ event: "payment.failed", payload: { payment: { entity: { id: "pay_f", order_id: "order_f" } } } });
    const response = await webhookRequest(body, hmacSha256Hex(WEBHOOK_SECRET, body), "evt_f");
    expect(response.status).toBe(200);
    expect(getBillingOrder("order_f")!.status).toBe("failed");
    expect(subscriptionAllowsAccess(getSubscription("failed-user"))).toBe(true);
  });
});

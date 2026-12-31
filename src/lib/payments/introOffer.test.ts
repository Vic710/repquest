import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as signup } from "@/app/api/auth/signup/route";
import { POST as checkout } from "@/app/api/billing/checkout/route";
import { POST as confirm } from "@/app/api/billing/confirm/route";
import { GET as status } from "@/app/api/billing/status/route";
import { resetDbForTests } from "@/lib/db";
import { hmacSha256Hex } from "@/lib/payments/signature";
import { getBillingOrder, hasUsedIntroOffer } from "@/lib/payments/billingOrders";
import { getSubscription } from "@/lib/subscriptionStore";
import { getPublicPricing } from "@/lib/pricing";

let dataDir = "";
const KEY_SECRET = "test_key_secret";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-intro-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
  vi.stubEnv("REPQUEST_RELEASE_MODE", "1");
  vi.stubEnv("REPQUEST_GUEST_DEMO", "0");
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_unit");
  vi.stubEnv("RAZORPAY_KEY_SECRET", KEY_SECRET);
  vi.stubEnv("RAZORPAY_BILLING_MODE", "");
  vi.stubEnv("PAYMENT_PROVIDER", "razorpay");
  vi.stubEnv("REPQUEST_PRICE_MONTHLY_PAISE", "");
  vi.stubEnv("REPQUEST_PRICE_YEARLY_PAISE", "");
  vi.stubEnv("REPQUEST_INTRO_OFFER_ENABLED", "");
  vi.stubEnv("REPQUEST_INTRO_PRICE_PAISE", "");
  vi.stubEnv("REPQUEST_INTRO_DAYS", "");
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

async function signedInUser(email: string) {
  const created = await signup(
    new Request("http://localhost/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "password1", displayName: "Test" }),
    }),
  );
  const data = (await created.json()) as { user: { id: string } };
  return { cookie: (created.headers.get("set-cookie") ?? "").split(";")[0] ?? "", userId: data.user.id };
}

let orderSeq = 0;
function stubRazorpay(payments: Record<string, Record<string, unknown>>) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url === "https://api.razorpay.com/v1/orders" && init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { amount: number; currency: string };
        orderSeq += 1;
        return Response.json({ id: `order_intro${orderSeq}`, amount: body.amount, currency: body.currency });
      }
      const match = url.match(/\/v1\/payments\/(.+)$/);
      if (match && payments[match[1]]) return Response.json(payments[match[1]]);
      return Response.json({ error: "unexpected" }, { status: 500 });
    }),
  );
}

async function startCheckout(cookie: string, interval: string) {
  const response = await checkout(
    new Request("http://localhost/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ interval }),
    }),
  );
  return { status: response.status, data: (await response.json()) as { error?: string; code?: string; checkout?: { orderId: string; amountPaise: number; description: string } } };
}

async function payOrder(cookie: string, orderId: string, paymentId: string) {
  return confirm(
    new Request("http://localhost/api/billing/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        razorpay_signature: hmacSha256Hex(KEY_SECRET, `${orderId}|${paymentId}`),
      }),
    }),
  );
}

async function introStatus(cookie: string) {
  const response = await status(new Request("http://localhost/api/billing/status", { headers: { cookie } }));
  return (await response.json()) as { introAvailable: boolean; premium: boolean };
}

describe("pricing defaults", () => {
  it("defaults to ₹129 monthly, ₹799 yearly, and a ₹19 / 14-day starter offer", () => {
    const pricing = getPublicPricing();
    expect(pricing.monthlyPaise).toBe(12900);
    expect(pricing.yearlyPaise).toBe(79900);
    expect(pricing.intro).toMatchObject({ enabled: true, pricePaise: 1900, days: 14 });
  });

  it("reads intro offer settings from env", () => {
    vi.stubEnv("REPQUEST_INTRO_PRICE_PAISE", "4900");
    vi.stubEnv("REPQUEST_INTRO_DAYS", "30");
    vi.stubEnv("REPQUEST_INTRO_OFFER_ENABLED", "0");
    expect(getPublicPricing().intro).toMatchObject({ enabled: false, pricePaise: 4900, days: 30 });
  });
});

describe("starter offer", () => {
  it("sells the intro pass for the intro price and unlocks exactly the intro days", async () => {
    const { cookie, userId } = await signedInUser("test-intro-buy@example.com");
    expect((await introStatus(cookie)).introAvailable).toBe(true);
    stubRazorpay({ pay_intro1: { id: "pay_intro1", order_id: "order_intro1", status: "captured", amount: 1900, currency: "INR" } });
    orderSeq = 0;
    const started = await startCheckout(cookie, "intro");
    expect(started.status).toBe(200);
    expect(started.data.checkout?.amountPaise).toBe(1900);
    expect(started.data.checkout?.description).toBe("14-day starter pass");
    const orderId = started.data.checkout!.orderId;
    expect(getBillingOrder(orderId)?.planInterval).toBe("intro");

    const paid = await payOrder(cookie, orderId, "pay_intro1");
    expect(paid.status).toBe(200);
    const sub = getSubscription(userId)!;
    expect(sub.status).toBe("active");
    const days = (Date.parse(sub.currentPeriodEnd!) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(13.9);
    expect(days).toBeLessThan(14.1);
    expect(hasUsedIntroOffer(userId)).toBe(true);
    expect((await introStatus(cookie)).introAvailable).toBe(false);
  });

  it("refuses a second intro purchase on the same account", async () => {
    const { cookie } = await signedInUser("test-intro-twice@example.com");
    stubRazorpay({ pay_intro1: { id: "pay_intro1", order_id: "order_intro1", status: "captured", amount: 1900, currency: "INR" } });
    orderSeq = 0;
    const first = await startCheckout(cookie, "intro");
    await payOrder(cookie, first.data.checkout!.orderId, "pay_intro1");
    const second = await startCheckout(cookie, "intro");
    expect(second.status).toBe(409);
    expect(second.data.code).toBe("intro_used");
    const monthly = await startCheckout(cookie, "monthly");
    expect(monthly.status).toBe(200);
  });

  it("still offers the intro after an abandoned or failed intro checkout", async () => {
    const { cookie, userId } = await signedInUser("test-intro-abandon@example.com");
    stubRazorpay({});
    orderSeq = 0;
    const first = await startCheckout(cookie, "intro");
    expect(first.status).toBe(200);
    expect(hasUsedIntroOffer(userId)).toBe(false);
    const again = await startCheckout(cookie, "intro");
    expect(again.status).toBe(200);
  });

  it("does not grant a second intro if two intro orders were opened before paying", async () => {
    const { cookie, userId } = await signedInUser("test-intro-parallel@example.com");
    orderSeq = 0;
    stubRazorpay({
      pay_p1: { id: "pay_p1", order_id: "order_intro1", status: "captured", amount: 1900, currency: "INR" },
      pay_p2: { id: "pay_p2", order_id: "order_intro2", status: "captured", amount: 1900, currency: "INR" },
    });
    const a = await startCheckout(cookie, "intro");
    const b = await startCheckout(cookie, "intro");
    expect((await payOrder(cookie, a.data.checkout!.orderId, "pay_p1")).status).toBe(200);
    const endAfterFirst = getSubscription(userId)!.currentPeriodEnd;
    const second = await payOrder(cookie, b.data.checkout!.orderId, "pay_p2");
    expect(second.status).toBe(409);
    expect(getSubscription(userId)!.currentPeriodEnd).toBe(endAfterFirst);
  });

  it("rejects the intro offer when it is disabled or in subscriptions mode", async () => {
    const { cookie } = await signedInUser("test-intro-off@example.com");
    stubRazorpay({});
    vi.stubEnv("REPQUEST_INTRO_OFFER_ENABLED", "0");
    expect((await startCheckout(cookie, "intro")).status).toBe(400);
    vi.stubEnv("REPQUEST_INTRO_OFFER_ENABLED", "1");
    vi.stubEnv("RAZORPAY_BILLING_MODE", "subscriptions");
    expect((await startCheckout(cookie, "intro")).status).toBe(400);
  });
});

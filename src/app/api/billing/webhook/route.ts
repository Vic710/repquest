import { randomUUID } from "node:crypto";
import { getPaymentProvider, mapProviderStatus } from "@/lib/payments/provider";
import {
  findUserIdByProviderSubscription,
  getSubscription,
  rememberBillingEvent,
  upsertSubscription,
} from "@/lib/subscriptionStore";
import { getBillingOrder, grantPassForPaidOrder, markBillingOrderFailed } from "@/lib/payments/billingOrders";
import { fetchRazorpayPayment } from "@/lib/payments/razorpay";

export const dynamic = "force-dynamic";

interface PaymentEntity {
  id?: string;
  order_id?: string;
  status?: string;
  amount?: number;
  currency?: string;
}

interface OrderWebhookPayload {
  event?: string;
  payload?: {
    payment?: { entity?: PaymentEntity };
    order?: { entity?: { id?: string; amount?: number; status?: string } };
  };
}

const ORDER_EVENTS = new Set(["payment.captured", "order.paid", "payment.failed"]);

export async function POST(request: Request) {
  const rawBody = await request.text();
  const provider = getPaymentProvider();
  if (!provider.verifyWebhook(rawBody, request.headers)) {
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }

  let eventType = "unknown";
  try {
    eventType = (JSON.parse(rawBody) as { event?: string }).event ?? "unknown";
  } catch {
    return Response.json({ error: "invalid_payload" }, { status: 400 });
  }

  if (provider.id === "razorpay" && ORDER_EVENTS.has(eventType)) {
    return handleOrderEvent(rawBody, eventType, request.headers, provider.id);
  }

  let parsed: ReturnType<typeof provider.parseWebhook>;
  try {
    parsed = provider.parseWebhook(rawBody);
  } catch {
    return Response.json({ error: "invalid_payload" }, { status: 400 });
  }

  const eventId =
    request.headers.get("x-razorpay-event-id") ||
    parsed.eventId ||
    `${parsed.eventType}:${parsed.subscriptionId ?? "none"}`;

  const inserted = rememberBillingEvent({
    id: `bill:${randomUUID()}`,
    provider: provider.id,
    eventId,
    eventType: parsed.eventType,
    payloadJson: rawBody.slice(0, 20_000),
  });
  if (!inserted) {
    return Response.json({ ok: true, duplicate: true });
  }

  const userId =
    parsed.userId ||
    (parsed.subscriptionId ? findUserIdByProviderSubscription(parsed.subscriptionId) : null);
  const status = mapProviderStatus(parsed.status) ?? statusFromEvent(parsed.eventType);
  if (userId && status) {
    const current = getSubscription(userId);
    upsertSubscription({
      userId,
      provider: provider.id,
      providerSubscriptionId: parsed.subscriptionId ?? current?.providerSubscriptionId ?? null,
      planInterval: current?.planInterval ?? "monthly",
      status,
      trialEndsAt: current?.trialEndsAt ?? null,
      currentPeriodEnd: current?.currentPeriodEnd ?? null,
      cancelAtPeriodEnd: status === "cancelled",
    });
  }

  return Response.json({ ok: true });
}

/**
 * One-time pass events. The order must be one we created, and for a grant the
 * payment is re-read from Razorpay so a signed event alone cannot unlock a pass
 * for the wrong amount.
 */
async function handleOrderEvent(rawBody: string, eventType: string, headers: Headers, providerId: string) {
  let payload: OrderWebhookPayload;
  try {
    payload = JSON.parse(rawBody) as OrderWebhookPayload;
  } catch {
    return Response.json({ error: "invalid_payload" }, { status: 400 });
  }
  const payment = payload.payload?.payment?.entity;
  const orderId = payment?.order_id ?? payload.payload?.order?.entity?.id ?? "";
  const paymentId = payment?.id ?? "";

  const eventId =
    headers.get("x-razorpay-event-id") || `${eventType}:${paymentId || orderId || "none"}`;
  const inserted = rememberBillingEvent({
    id: `bill:${randomUUID()}`,
    provider: providerId,
    eventId,
    eventType,
    payloadJson: rawBody.slice(0, 20_000),
  });
  if (!inserted) return Response.json({ ok: true, duplicate: true });

  const order = orderId ? getBillingOrder(orderId) : null;
  if (!order) return Response.json({ ok: true, ignored: true });

  if (eventType === "payment.failed") {
    markBillingOrderFailed(orderId);
    return Response.json({ ok: true });
  }

  if (!paymentId) return Response.json({ ok: true, ignored: true });
  const remote = await fetchRazorpayPayment(paymentId);
  if (!remote) return Response.json({ error: "payment_lookup_failed" }, { status: 502 });
  const paid = remote.status === "captured" || remote.status === "authorized";
  const matches =
    remote.order_id === orderId &&
    Number(remote.amount) === order.amountPaise &&
    String(remote.currency).toUpperCase() === order.currency.toUpperCase();
  if (!paid || !matches) return Response.json({ ok: true, ignored: true });

  const grant = grantPassForPaidOrder(orderId, paymentId);
  if (grant?.introAlreadyUsed) return Response.json({ ok: true, granted: false, introAlreadyUsed: true });
  return Response.json({ ok: true, granted: Boolean(grant?.granted), alreadyPaid: Boolean(grant?.alreadyPaid) });
}

function statusFromEvent(eventType: string): "active" | "pending" | "halted" | "cancelled" | "completed" | null {
  if (eventType.includes("activated") || eventType.includes("charged")) return "active";
  if (eventType.includes("pending")) return "pending";
  if (eventType.includes("halted")) return "halted";
  if (eventType.includes("cancelled") || eventType.includes("canceled")) return "cancelled";
  if (eventType.includes("completed")) return "completed";
  return null;
}

import { randomUUID } from "node:crypto";
import { getPaymentProvider, mapProviderStatus } from "@/lib/payments/provider";
import {
  findUserIdByProviderSubscription,
  getSubscription,
  rememberBillingEvent,
  upsertSubscription,
} from "@/lib/subscriptionStore";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const provider = getPaymentProvider();
  if (!provider.verifyWebhook(rawBody, request.headers)) {
    return Response.json({ error: "invalid_signature" }, { status: 400 });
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

function statusFromEvent(eventType: string): "active" | "pending" | "halted" | "cancelled" | "completed" | null {
  if (eventType.includes("activated") || eventType.includes("charged")) return "active";
  if (eventType.includes("pending")) return "pending";
  if (eventType.includes("halted")) return "halted";
  if (eventType.includes("cancelled") || eventType.includes("canceled")) return "cancelled";
  if (eventType.includes("completed")) return "completed";
  return null;
}

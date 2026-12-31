import { getDb } from "@/lib/db";
import type { PlanInterval } from "@/lib/pricing";
import { getSubscription, upsertSubscription } from "@/lib/subscriptionStore";

export type BillingOrderStatus = "created" | "paid" | "failed";

export interface BillingOrderRecord {
  orderId: string;
  userId: string;
  provider: string;
  planInterval: PlanInterval;
  amountPaise: number;
  currency: string;
  status: BillingOrderStatus;
  paymentId: string | null;
  createdAt: string;
  paidAt: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** One-time pass length. Monthly = 30 days, yearly = 365 days. */
export function passDurationDays(interval: PlanInterval): number {
  return interval === "yearly" ? 365 : 30;
}

function mapRow(row: Record<string, unknown>): BillingOrderRecord {
  return {
    orderId: String(row.order_id),
    userId: String(row.user_id),
    provider: String(row.provider),
    planInterval: row.plan_interval === "yearly" ? "yearly" : "monthly",
    amountPaise: Number(row.amount_paise),
    currency: String(row.currency),
    status: String(row.status) as BillingOrderStatus,
    paymentId: row.payment_id == null ? null : String(row.payment_id),
    createdAt: String(row.created_at),
    paidAt: row.paid_at == null ? null : String(row.paid_at),
  };
}

export function recordBillingOrder(options: {
  orderId: string;
  userId: string;
  provider: string;
  planInterval: PlanInterval;
  amountPaise: number;
  currency: string;
}): void {
  getDb()
    .prepare(
      `INSERT INTO billing_orders (order_id, user_id, provider, plan_interval, amount_paise, currency, status, payment_id, created_at, paid_at)
       VALUES (?, ?, ?, ?, ?, ?, 'created', NULL, ?, NULL)
       ON CONFLICT(order_id) DO NOTHING`,
    )
    .run(
      options.orderId,
      options.userId,
      options.provider,
      options.planInterval,
      options.amountPaise,
      options.currency,
      new Date().toISOString(),
    );
}

export function getBillingOrder(orderId: string): BillingOrderRecord | null {
  const row = getDb().prepare(`SELECT * FROM billing_orders WHERE order_id = ?`).get(orderId) as
    | Record<string, unknown>
    | undefined;
  return row ? mapRow(row) : null;
}

export function markBillingOrderFailed(orderId: string): void {
  getDb()
    .prepare(`UPDATE billing_orders SET status = 'failed' WHERE order_id = ? AND status = 'created'`)
    .run(orderId);
}

export interface GrantResult {
  granted: boolean;
  alreadyPaid: boolean;
  userId: string;
  planInterval: PlanInterval;
  currentPeriodEnd: string | null;
}

/**
 * Marks a one-time order paid and extends the user's premium entitlement.
 * Idempotent: a second call for the same paid order does not extend again.
 * If the user still has time left, the new pass is added after the current end.
 */
export function grantPassForPaidOrder(orderId: string, paymentId: string, now = new Date()): GrantResult | null {
  const db = getDb();
  const order = getBillingOrder(orderId);
  if (!order) return null;
  if (order.status === "paid") {
    const current = getSubscription(order.userId);
    return {
      granted: true,
      alreadyPaid: true,
      userId: order.userId,
      planInterval: order.planInterval,
      currentPeriodEnd: current?.currentPeriodEnd ?? null,
    };
  }

  const updated = db
    .prepare(
      `UPDATE billing_orders SET status = 'paid', payment_id = ?, paid_at = ? WHERE order_id = ? AND status <> 'paid'`,
    )
    .run(paymentId, now.toISOString(), orderId) as { changes: number };
  if (updated.changes === 0) {
    const current = getSubscription(order.userId);
    return {
      granted: true,
      alreadyPaid: true,
      userId: order.userId,
      planInterval: order.planInterval,
      currentPeriodEnd: current?.currentPeriodEnd ?? null,
    };
  }

  const current = getSubscription(order.userId);
  const currentEnd = current?.currentPeriodEnd ? Date.parse(current.currentPeriodEnd) : NaN;
  const stillActive =
    current &&
    (current.status === "active" || current.status === "trialing" || current.status === "cancelled") &&
    Number.isFinite(currentEnd) &&
    currentEnd > now.getTime();
  const base = stillActive ? currentEnd : now.getTime();
  const end = new Date(base + passDurationDays(order.planInterval) * DAY_MS).toISOString();

  upsertSubscription({
    userId: order.userId,
    provider: order.provider,
    providerSubscriptionId: order.orderId,
    planInterval: order.planInterval,
    status: "active",
    trialEndsAt: null,
    currentPeriodEnd: end,
    cancelAtPeriodEnd: true,
  });

  return {
    granted: true,
    alreadyPaid: false,
    userId: order.userId,
    planInterval: order.planInterval,
    currentPeriodEnd: end,
  };
}

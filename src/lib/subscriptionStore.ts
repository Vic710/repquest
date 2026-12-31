import { getDb } from "@/lib/db";
import type { PlanInterval } from "@/lib/pricing";

export type SubscriptionStatus =
  | "none"
  | "trialing"
  | "active"
  | "pending"
  | "halted"
  | "cancelled"
  | "completed";

export interface SubscriptionRecord {
  userId: string;
  provider: string;
  providerSubscriptionId: string | null;
  planInterval: PlanInterval;
  status: SubscriptionStatus;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export function getSubscription(userId: string): SubscriptionRecord | null {
  const row = getDb()
    .prepare(`SELECT * FROM subscriptions WHERE user_id = ?`)
    .get(userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    userId: String(row.user_id),
    provider: String(row.provider),
    providerSubscriptionId: row.provider_subscription_id == null ? null : String(row.provider_subscription_id),
    planInterval: row.plan_interval === "yearly" ? "yearly" : "monthly",
    status: String(row.status) as SubscriptionStatus,
    trialEndsAt: row.trial_ends_at == null ? null : String(row.trial_ends_at),
    currentPeriodEnd: row.current_period_end == null ? null : String(row.current_period_end),
    cancelAtPeriodEnd: Number(row.cancel_at_period_end) === 1,
  };
}

export function upsertSubscription(record: SubscriptionRecord): void {
  getDb()
    .prepare(
      `INSERT INTO subscriptions (
        user_id, provider, provider_subscription_id, plan_interval, status,
        trial_ends_at, current_period_end, cancel_at_period_end, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET
        provider = excluded.provider,
        provider_subscription_id = excluded.provider_subscription_id,
        plan_interval = excluded.plan_interval,
        status = excluded.status,
        trial_ends_at = excluded.trial_ends_at,
        current_period_end = excluded.current_period_end,
        cancel_at_period_end = excluded.cancel_at_period_end,
        updated_at = excluded.updated_at`,
    )
    .run(
      record.userId,
      record.provider,
      record.providerSubscriptionId,
      record.planInterval,
      record.status,
      record.trialEndsAt,
      record.currentPeriodEnd,
      record.cancelAtPeriodEnd ? 1 : 0,
      new Date().toISOString(),
    );
}

export function subscriptionAllowsAccess(record: SubscriptionRecord | null): boolean {
  if (!record) return false;
  if (record.status === "active" || record.status === "trialing") {
    // One-time passes always carry an end date; subscriptions may not.
    if (record.currentPeriodEnd) return Date.parse(record.currentPeriodEnd) > Date.now();
    return true;
  }
  if (record.status === "cancelled" && record.currentPeriodEnd) {
    return Date.parse(record.currentPeriodEnd) > Date.now();
  }
  return false;
}

export function findUserIdByProviderSubscription(providerSubscriptionId: string): string | null {
  const row = getDb()
    .prepare(`SELECT user_id FROM subscriptions WHERE provider_subscription_id = ?`)
    .get(providerSubscriptionId) as { user_id: string } | undefined;
  return row?.user_id ?? null;
}

export function rememberBillingEvent(options: {
  id: string;
  provider: string;
  eventId: string;
  eventType: string;
  payloadJson: string;
}): boolean {
  try {
    getDb()
      .prepare(
        `INSERT INTO billing_events (id, provider, event_id, event_type, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        options.id,
        options.provider,
        options.eventId,
        options.eventType,
        options.payloadJson,
        new Date().toISOString(),
      );
    return true;
  } catch {
    return false;
  }
}

export function saveOnboardingAnswers(userId: string, answersJson: string): void {
  getDb()
    .prepare(
      `INSERT INTO onboarding_answers (user_id, answers_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET answers_json = excluded.answers_json, updated_at = excluded.updated_at`,
    )
    .run(userId, answersJson, new Date().toISOString());
}

export function readOnboardingAnswers(userId: string): string | null {
  const row = getDb()
    .prepare("SELECT answers_json FROM onboarding_answers WHERE user_id = ?")
    .get(userId) as { answers_json: string } | undefined;
  return row?.answers_json ?? null;
}

export function saveGeneratedPlan(userId: string, planJson: string, source: string): void {
  getDb()
    .prepare(
      `INSERT INTO generated_plans (user_id, plan_json, source, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET plan_json = excluded.plan_json, source = excluded.source, created_at = excluded.created_at`,
    )
    .run(userId, planJson, source, new Date().toISOString());
}

export function readGeneratedPlan(userId: string): { planJson: string; source: string } | null {
  const row = getDb()
    .prepare(`SELECT plan_json, source FROM generated_plans WHERE user_id = ?`)
    .get(userId) as { plan_json: string; source: string } | undefined;
  if (!row) return null;
  return { planJson: row.plan_json, source: row.source };
}

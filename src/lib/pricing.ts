export type PlanInterval = "monthly" | "yearly";

export interface PublicPricing {
  currency: string;
  monthlyPaise: number;
  yearlyPaise: number;
  trialDays: number;
  monthlyLabel: string;
  yearlyLabel: string;
  yearlyMonthlyLabel: string;
}

function readPaise(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.round(parsed);
}

function readTrialDays(): number {
  const raw = process.env.REPQUEST_TRIAL_DAYS?.trim();
  if (!raw) return 7;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) return 7;
  return Math.min(30, Math.round(parsed));
}

export function formatInrFromPaise(paise: number): string {
  const rupees = paise / 100;
  const formatted = Number.isInteger(rupees) ? String(rupees) : rupees.toFixed(2);
  return `₹${formatted}`;
}

/** Display prices. Checkout still charges the provider plan ids, which must match these amounts. */
export function getPublicPricing(): PublicPricing {
  const monthlyPaise = readPaise("REPQUEST_PRICE_MONTHLY_PAISE", 29900);
  const yearlyPaise = readPaise("REPQUEST_PRICE_YEARLY_PAISE", 199900);
  const currency = process.env.REPQUEST_CURRENCY?.trim() || "INR";
  const yearlyPerMonth = Math.round(yearlyPaise / 12 / 100) * 100;
  return {
    currency,
    monthlyPaise,
    yearlyPaise,
    trialDays: readTrialDays(),
    monthlyLabel: formatInrFromPaise(monthlyPaise),
    yearlyLabel: formatInrFromPaise(yearlyPaise),
    yearlyMonthlyLabel: formatInrFromPaise(yearlyPerMonth),
  };
}

export function isPlanInterval(value: unknown): value is PlanInterval {
  return value === "monthly" || value === "yearly";
}

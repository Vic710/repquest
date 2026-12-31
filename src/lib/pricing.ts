export type PlanInterval = "monthly" | "yearly";

/** What a one-time order can buy. "intro" is the once-per-account starter pass. */
export type PassKind = PlanInterval | "intro";

export function isPassKind(value: unknown): value is PassKind {
  return value === "monthly" || value === "yearly" || value === "intro";
}

export interface IntroOffer {
  enabled: boolean;
  pricePaise: number;
  days: number;
  priceLabel: string;
}

export interface PublicPricing {
  currency: string;
  monthlyPaise: number;
  yearlyPaise: number;
  trialDays: number;
  monthlyLabel: string;
  yearlyLabel: string;
  yearlyMonthlyLabel: string;
  /** Price of one monthly pass, used as the anchor for the intro offer. */
  intro: IntroOffer;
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
  const monthlyPaise = readPaise("REPQUEST_PRICE_MONTHLY_PAISE", 12900);
  const yearlyPaise = readPaise("REPQUEST_PRICE_YEARLY_PAISE", 79900);
  const currency = process.env.REPQUEST_CURRENCY?.trim() || "INR";
  const yearlyPerMonth = Math.round(yearlyPaise / 12 / 100) * 100;
  const introFlag = process.env.REPQUEST_INTRO_OFFER_ENABLED?.trim().toLowerCase();
  const introEnabled = !(introFlag === "0" || introFlag === "false" || introFlag === "no");
  const introDaysRaw = Number(process.env.REPQUEST_INTRO_DAYS?.trim() || "14");
  const introDays = Number.isFinite(introDaysRaw) && introDaysRaw >= 1 ? Math.min(90, Math.round(introDaysRaw)) : 14;
  const introPricePaise = readPaise("REPQUEST_INTRO_PRICE_PAISE", 1900);
  return {
    currency,
    monthlyPaise,
    yearlyPaise,
    trialDays: readTrialDays(),
    monthlyLabel: formatInrFromPaise(monthlyPaise),
    yearlyLabel: formatInrFromPaise(yearlyPaise),
    yearlyMonthlyLabel: formatInrFromPaise(yearlyPerMonth),
    intro: {
      enabled: introEnabled,
      pricePaise: introPricePaise,
      days: introDays,
      priceLabel: formatInrFromPaise(introPricePaise),
    },
  };
}

export function isPlanInterval(value: unknown): value is PlanInterval {
  return value === "monthly" || value === "yearly";
}

# Pricing and intro offer research

Researched 31 Dec 2026 for the release paywall. Prices change often and some figures come from third-party trackers, so treat them as indicative.

## What comparable apps charge

| App | India / listed price | Intro mechanic | Source |
| --- | --- | --- | --- |
| Runna | $19.99/month, $119.99/year (US); annual is about half the monthly cost over a year | 7-day free trial; 14 days with a referral; 14 to 30 days through Strava bundles | [the5krunner](https://the5krunner.com/2026/10/14/is-runna-free/), [Runna support](https://support.runna.com/en/articles/8112247-managing-your-subscription-and-how-runna-premium-works) |
| Strava | India: about ₹999/year, the lowest of 121 countries; monthly about $1.59 in India | Free trial, student plan discount | [Subscription Land](https://subscriptionland.com/services/strava/annual/USD), [Strava pricing FAQ](https://support.strava.com/hc/en-us/articles/13013167258381-Subscription-Pricing-FAQ) |
| Duolingo Super | India: ₹499/month list price | Free trial; telecom bundles (for example Airtel) | [itscheaper.in](https://itscheaper.in/duolingo/india/), [Beebom](https://gadgets.beebom.com/news/airtel-users-get-1-year-of-super-duolingo-free-how-claim-it) |
| HealthifyMe | Smart about ₹300 to ₹500/month, about ₹2,499/year (about ₹208/month) | Longer prepaid plans cost much less per month | [NutriScan](https://nutriscan.app/blog/posts/healthifyme-pricing-2026-india-plans-63a87b21d0) |
| Cult.fit | 12-month packs; per-month cost far below the 1-month pass | Struck-through "was" prices on longer packs | [ultrafit360](https://ultrafit360.com/blog/cult-fit-membership-price-2026) |
| Fitbod | $15.99/month, $95.99/year | 7-day free trial | [Trainera](https://trainera.fit/blogs/fitbod-pricing) |
| Ladder | $29.99/month, $179.99/year | Free trial, no card required | [Ladder help](https://www.joinladder.com/help-center/membership-plans-and-pricing) |
| Thenx | $19.99/month, $119.99/year | none listed | [Thenx app](https://thenx.com/pages/app) |
| Spotify India | Premium Standard ₹139/month, or ₹1,390 for 12 months prepaid; earlier Mini plans were ₹7 for 1 day and ₹25 for 1 week | Very cheap short passes; prepaid annual without auto-renew | [Subspace](https://subspace.money/subscriptions/spotify-premium-price) |
| YouTube Premium India | Student ₹89/month, Music student ₹59/month | Student pricing | [Subspace](https://subspace.money/subscriptions/youtube-premium-student) |
| SonyLIV | ₹399/month or ₹1,499/year (about ₹125/month) | Yearly discount | [Technosports](https://technosports.co.in/sonyliv-subscription-plans-india-2026/) |
| JioHotstar | Reported ₹1 trial for a month or more, then full price | ₹1 trial that renews at full price | [Moneycontrol](https://www.moneycontrol.com/technology/jiohotstar-subscription-at-re-1-here-s-how-to-get-the-trial-offer-article-13647514.html) |

## Intro offers and conversion

- RevenueCat describes a case where an introductory offer (an 85% introductory discount) lifted install-to-pay conversion from 3% to 14%: [RevenueCat](https://www.revenuecat.com/blog/growth/introductory-offers-apps). This is one case study, not a guarantee.
- Fitness apps mostly use free trials of 7 to 14 days that turn into paid auto-renewing subscriptions. That needs subscriptions, which Razorpay keeps locked until KYC.
- Indian consumer apps use very low entry prices: ₹1 trials, Spotify Mini day and week passes, student plans under ₹100.

## Rules that apply

- Razorpay orders must be at least ₹1.00 (100 paise): [Razorpay Orders API](https://razorpay.com/docs/api/orders/create).
- Razorpay subscription offers support percentage and flat discounts on subscription charges, which becomes relevant once Subscriptions is active: [Razorpay subscription offers](https://razorpay.com/docs/payments/subscriptions/offers/).
- India's CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023 ban false urgency (fake countdowns or scarcity), drip pricing, bait and switch, and hidden trial-to-paid conversion: [summary of the guidelines](https://muffinmedia.co/blog/dark-patterns). So: no countdown timer, no fake "only today" scarcity, and the price after the offer must be stated next to it.

## Takeaways for RepQuest

1. ₹299/month and ₹1,999/year sit above Indian consumer subscriptions aimed at young users (Spotify ₹139/month, YouTube student ₹89/month, Strava India ₹999/year). Lower both.
2. Annual plans are usually priced at a clear discount to twelve monthly payments, and the yearly option is shown as the best value.
3. A cheap paid starter period ("first weeks cheap") lowers the first-purchase barrier while keeping the pay-first model. Unlike a ₹1 trial that auto-renews, a one-time starter pass does not charge again.
4. Keep it honest: show the normal price as the anchor, say exactly what happens when the starter period ends, and use no timers.
5. Limit the starter offer to once per account so it cannot be repeated instead of buying a pass.

## Decision

- Monthly pass: ₹129 for 30 days.
- Yearly pass: ₹799 for 365 days (about ₹67/month, around 48% less than twelve monthly passes).
- Starter offer: first 14 days for ₹19, once per account, one-time payment, no auto-renewal.
- All configurable by env: `REPQUEST_PRICE_MONTHLY_PAISE`, `REPQUEST_PRICE_YEARLY_PAISE`, `REPQUEST_INTRO_OFFER_ENABLED`, `REPQUEST_INTRO_PRICE_PAISE`, `REPQUEST_INTRO_DAYS`.

# Payments, auth, and database setup

RepQuest release mode uses web checkout. It does not use Play Store or App Store billing. Nothing in this branch is live until you set the environment variables and turn release mode on. The current public judge app stays on guest demo until you do that.

Recurring cost stays **$0** until people pay:

- Turso free tier for the hosted SQLite database
- Google OAuth has no monthly fee
- Razorpay has no setup fee and no monthly fee; it charges per successful payment
- Resend is optional and only needed to send verification and reset mail

Use **test mode** keys until you are ready for real charges.

## 1. Turso database

1. Create a free account at [https://turso.tech](https://turso.tech).
2. Create a database, for example `repquest`.
3. Create a database token with read and write access.
4. Set:

```bash
TURSO_DATABASE_URL=libsql://your-db-name-your-org.turso.io
TURSO_AUTH_TOKEN=your-token
```

Leave both empty for local development. The app then keeps using the local SQLite file under `.repquest-data/`.

The first request creates the tables, including users, sessions, profiles, plans, logs, and subscriptions.

## 2. Session secret

Generate a long random string and set:

```bash
REPQUEST_SESSION_SECRET=replace-with-a-long-random-string
```

This signs session cookies and guest cookies. Do not reuse the Sarvam key in production.

## 3. Google sign-in

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create or pick a project.
3. Configure the OAuth consent screen. App name: RepQuest. Add your support email. Scopes: `openid`, `email`, `profile`.
4. Create an OAuth client of type **Web application**.
5. Authorized JavaScript origins:
   - `http://localhost:3000`
   - your future production origin
6. Authorized redirect URIs:
   - `http://localhost:3000/api/auth/google/callback`
   - `https://your-production-host/api/auth/google/callback`
7. Set:

```bash
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
APP_BASE_URL=http://localhost:3000
```

`APP_BASE_URL` must match the origin users open, with no trailing slash.

## 4. Email verification and password reset

Email/password accounts need a verified inbox before release-mode training unlocks. Password reset uses the same mailer.

1. Create a free [Resend](https://resend.com) account.
2. Verify a sending domain, or use Resend’s onboarding sender while testing.
3. Set:

```bash
RESEND_API_KEY=re_xxxxxxxxx
AUTH_EMAIL_FROM=RepQuest <noreply@your-domain>
```

Without `RESEND_API_KEY`, local development auto-verifies new email accounts so you can test the funnel. Production release mode does not auto-verify.

## 5. Razorpay (default payment provider)

Razorpay is the default because RepQuest’s audience pays in India: UPI, cards, and subscriptions, with no monthly platform fee. Stripe and Lemon Squeezy stay behind the same provider interface if you switch later.

1. Create a Razorpay account at [https://dashboard.razorpay.com](https://dashboard.razorpay.com).
2. Complete KYC before live mode. Test mode works before KYC.
3. Stay in **Test mode**.
4. Open Account & Settings → API Keys and generate a test key. The key id starts with `rzp_test_`.
5. Billing mode. Razorpay Subscriptions only activates after KYC, so the default is **one-time Orders checkout**:
   - `RAZORPAY_BILLING_MODE=orders` (or unset): the paywall sells a monthly pass (30 days, ₹299) or a yearly pass (365 days, ₹1,999). Each purchase is a Razorpay Order paid through Checkout. Nothing renews automatically.
   - `RAZORPAY_BILLING_MODE=subscriptions`: auto-renewing plans. Only switch after Subscriptions is active, and then create two subscription plans:
     - Monthly plan, period monthly, interval 1
     - Yearly plan, period yearly, interval 1
6. Optional trial: create the plans with a trial, or set `REPQUEST_TRIAL_DAYS` and we start the subscription after that many days. Confirm the plan settings in the dashboard before you advertise a trial.
7. Open Webhooks, add:
   - URL: `https://your-production-host/api/billing/webhook`
   - Secret: a secret you also put in `RAZORPAY_WEBHOOK_SECRET`
   - Events for orders mode: `payment.captured`, `order.paid`, `payment.failed`
   - Extra events for subscriptions mode: `subscription.activated`, `subscription.charged`, `subscription.cancelled`, `subscription.completed`, `subscription.halted`, `subscription.pending`
8. Set:

```bash
PAYMENT_PROVIDER=razorpay
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=your-test-secret
RAZORPAY_WEBHOOK_SECRET=your-webhook-secret
RAZORPAY_BILLING_MODE=orders
# Only for RAZORPAY_BILLING_MODE=subscriptions:
RAZORPAY_PLAN_MONTHLY=plan_xxxxxxxx
RAZORPAY_PLAN_YEARLY=plan_xxxxxxxx
REPQUEST_PRICE_MONTHLY_PAISE=29900
REPQUEST_PRICE_YEARLY_PAISE=199900
REPQUEST_TRIAL_DAYS=7
REPQUEST_CURRENCY=INR
```

Suggested India price points, not hardcoded as the only legal prices:

- Monthly: ₹299
- Yearly: ₹1,999 (about ₹167 per month)

Change the paise values and the Razorpay plan amounts together. The paywall reads the paise env vars. Checkout charges the Razorpay plan, so those two must match.

Test card from Razorpay’s docs: `4111 1111 1111 1111`, any future expiry, any CVV. Confirm the current test instruments in the Razorpay dashboard before a demo.

Webhook signatures are checked on the server with HMAC SHA256 over the raw body. The browser success callback is not enough to unlock the plan.

### Cancel

A signed-in athlete can cancel from the paywall or account state via `POST /api/billing/cancel`. That asks Razorpay to cancel the subscription. Also tell customers they can cancel from the receipt email Razorpay sends, and that you will cancel on request at your support address.

## 6. Optional providers

Leave these unset unless you switch `PAYMENT_PROVIDER`.

Stripe:

```bash
PAYMENT_PROVIDER=stripe
STRIPE_SECRET_KEY=sk_test_xxxxxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxx
STRIPE_PRICE_MONTHLY=price_xxxxxxxx
STRIPE_PRICE_YEARLY=price_xxxxxxxx
```

Lemon Squeezy:

```bash
PAYMENT_PROVIDER=lemonsqueezy
LEMONSQUEEZY_API_KEY=xxxxxxxx
LEMONSQUEEZY_STORE_ID=xxxxxxxx
LEMONSQUEEZY_WEBHOOK_SECRET=xxxxxxxx
LEMONSQUEEZY_VARIANT_MONTHLY=xxxxxxxx
LEMONSQUEEZY_VARIANT_YEARLY=xxxxxxxx
```

The Stripe and Lemon Squeezy adapters verify webhooks and refuse checkout until those values exist. Razorpay is the path to finish first.

## 7. Turn release mode on

Judge demo, current behavior:

```bash
REPQUEST_RELEASE_MODE=0
NEXT_PUBLIC_REPQUEST_RELEASE_MODE=0
REPQUEST_GUEST_DEMO=1
```

Paid release funnel:

```bash
REPQUEST_RELEASE_MODE=1
NEXT_PUBLIC_REPQUEST_RELEASE_MODE=1
REPQUEST_GUEST_DEMO=0
```

Set both release flags to the same value. The public flag only changes which screen loads. The server flag enforces auth and the paywall.

To keep a guest path during a private review of the release build:

```bash
REPQUEST_RELEASE_MODE=1
NEXT_PUBLIC_REPQUEST_RELEASE_MODE=1
REPQUEST_GUEST_DEMO=1
```

## 8. What you must do yourself

- Create the Turso database and paste the URL and token into the host environment.
- Create the Google OAuth client and add the real redirect URI.
- Create the Razorpay account, finish KYC before live charges, create test plans, and add the webhook URL.
- Add a sending domain if you want verification mail in production.
- Set `APP_BASE_URL` to the public origin.
- Do not commit `.env` or paste live secrets into the repo.
- Do not turn release mode on for the hackathon judge URL until judging is finished. The live app publishes from `main`.

## 9. One-time pass flow (orders mode)

1. The signed-in, verified athlete picks yearly or monthly and taps Continue to payment. `POST /api/billing/checkout` creates a Razorpay Order for the env price and stores it in `billing_orders` with status `created`.
2. The browser opens Razorpay Checkout with that `order_id`.
3. On success, Checkout returns `razorpay_order_id`, `razorpay_payment_id` and `razorpay_signature` to the page, which posts them to `POST /api/billing/confirm`.
4. The server checks that the order belongs to the signed-in user, verifies the signature (HMAC SHA256 of `order_id|payment_id` with the key secret), and re-reads the payment from Razorpay. The payment must be `captured` or `authorized`, for the same order, amount and currency.
5. The order is marked `paid` and the `subscriptions` row becomes `active` with `current_period_end` 30 or 365 days out. If time is still left, the new pass is added after the current end. Confirming the same order twice does not extend it twice.
6. Access ends when `current_period_end` passes. A one-time pass never renews, so cancel has nothing to stop at Razorpay; it just marks the row cancelled and keeps access until the end date.
7. If the athlete closes Checkout, the paywall says the payment was cancelled. If Razorpay reports a failed payment, it says the payment failed. In both cases the athlete stays on the paywall and is not premium.
8. The webhook is a backup for steps 3 to 5, for example if the browser closes before confirm. It verifies `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET`, ignores orders it did not create, re-reads the payment from Razorpay before granting, and is idempotent per event id and per order.
9. After payment, the Plan tab shows the plan built from the quiz answers (release mode only).

## 10. Status on 31 Dec 2026 (release branch only)

Done:

- Turso database `repquest` (Mumbai) connected. Tables, including `billing_orders`, are created on the first database request.
- Razorpay test keys wired. Orders checkout, confirm, entitlement and webhook handling implemented and covered by unit tests.
- Full funnel tested locally on a 390x844 viewport in release mode: quiz, email signup, plan building, teaser, paywall, yearly pass, Razorpay Checkout, test card payment, premium unlocked, entitlement row in Turso. Cancel and failed payment both return to the paywall with a message.
- Session secret generated. Google OAuth client env wired for localhost.
- A webhook secret was generated and stored outside the repo. When a public URL exists, create the webhook in the Razorpay dashboard (Test mode, Webhooks) with that same secret and the events listed above.

Left:

- Finish Razorpay KYC, then activate Subscriptions if auto-renew is wanted, create the monthly and yearly plans, and set `RAZORPAY_BILLING_MODE=subscriptions`.
- Get a public domain. Google rejects `repquest.apps.grok.bot`, and the webhook needs a public HTTPS URL. Then add the production origin and redirect URI to the Google OAuth client.
- Set up Resend or another mailer so email accounts are verified in production. Without it, production release mode does not auto-verify email signups.
- Switch to live keys (`rzp_live_...`) only after KYC, and set a live webhook secret.
- Test card note: `4111 1111 1111 1111` is treated as an international card and is declined for this Indian account. Use the domestic test card `4100 2800 0000 1007`, any future expiry, any CVV, then Success on the mock bank page. On mobile Checkout, UPI shows only a QR code, with no field for a UPI ID.

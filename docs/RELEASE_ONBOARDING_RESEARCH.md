# Release onboarding and paywall research

This note records the public pattern RepQuest will use for a paid web release: a long personalized quiz, a plan reveal, then a hard paywall. It is a product brief, not a claim that any one recording is the current live build of those apps. Flows change. Sources below are public teardowns, vendor writeups, and one peer-reviewed paper.

## Pattern name

The pattern is an **onboarding quiz funnel** that ends in a **personalized plan reveal**, usually after a **labor-illusion plan-building animation**, then a paywall.

Related names used in public writeups:

- **Quiz-to-personal-plan.** Shotik groups Runna, Cal AI, Duolingo, MyFitnessPal, Flo, and Yazio in this family: a long quiz, a result, then price. [Shotik, Runna teardown](https://shotik.app/teardowns/runna)
- **Commitment ladder / sunk cost.** Each answered question is a small commitment. Noom’s web funnel is the extreme case: up to about 113 screens, with the paywall only after the person has invested time. [RevenueCat, Noom web-to-app teardown](https://www.revenuecat.com/blog/growth/web-to-app-onboarding-funnel)
- **Labor illusion.** A “building your plan” wait that shows the work being done. Buell and Norton found that visible operational effort can raise perceived value even when the result is the same. [Buell & Norton, Management Science, 2011](https://pubsonline.informs.org/doi/10.1287/mnsc.1110.1376). Product writeups apply the same idea to quiz apps: [Onboarding.online, Labor Illusion](https://onboarding.online/en/labor-illusion), [Nami ML, priming before the paywall](https://www.nami.ml/blog/priming-based-onboarding/).
- **Hard paywall vs freemium.** A hard paywall blocks the product until payment or trial start. A soft paywall can be closed. Freemium keeps a usable free tier and upsells later. BetterMe’s December 2026 recording is a hard paywall with no close control. Blinkist and Duolingo keep a free path. [Botsi, BetterMe](https://www.botsi.com/resources/flows/apps/betterme), [Shotik, Blinkist](https://shotik.app/examples/blinkist), [Botsi, Duolingo](https://www.botsi.com/resources/flows/apps/duolingo)
- **Free-trial timeline paywall.** Blinkist’s recorded paywall explains the trial as a timeline: trial starts today, a reminder before it ends, then the charge. That timeline is meant to reduce the fear of forgetting to cancel. [Shotik, Blinkist](https://shotik.app/examples/blinkist), [Botsi, Blinkist](https://www.botsi.com/resources/flows/apps/blinkist)

## What the reference apps do

| App | Quiz shape | Account timing | Plan moment | Paywall | Source |
| --- | --- | --- | --- | --- | --- |
| Runna | About 26 steps, goal, ability, schedule, plan summary | Early, around step 4 in the April 2025 recording | Plan summary, then paywall | Soft paywall with trial; annual vs monthly | [Shotik](https://shotik.app/teardowns/runna), [ScreensDesign](https://screensdesign.com/showcase/runna-running-training-plans) |
| Cal AI | About 18 steps | Late, after the plan summary | “Building your plan” loader, then custom plan summary | Soft trial paywall; payment reminder before the ask | [Shotik](https://shotik.app/teardowns/cal-ai) |
| Noom | Very long web quiz, behavioral questions, projected graph | Late, after investment | Personalized profile and projected result | Trial paywall after the long funnel | [RevenueCat](https://www.revenuecat.com/blog/growth/web-to-app-onboarding-funnel) |
| Fastic | 60+ screens: goal, body stats, habits, predictions | After the first paywall in one app recording | “Building your plan”, then personal plan | Paywall after the loader; web funnel also uses a loading step then checkout | [ScreensDesign](https://screensdesign.com/apps/fastic-ai-food-calorie-scanner/), [FunnelFox](https://funnelfox.com/web2app-funnels-library/fastic/) |
| BetterMe | About 34 screens, body stats, goal, pace | Early: create account or guest | “Creating your plan” with progress, then a named plan reveal | Hard paywall; monthly or 7-day trial with a reminder day | [Botsi](https://www.botsi.com/resources/flows/apps/betterme) |
| Ladder | Short: team and coach match | Early sign-in | Welcome workout before full plan access | Soft trial paywall | [Shotik](https://shotik.app/teardowns/ladder-strength-training-plans) |
| Duolingo | Short quiz, then a lesson path | After some quiz progress in recent recordings | First lesson is the value moment | Freemium upsell; Super vs free; trial reminder choice | [Botsi](https://www.botsi.com/resources/flows/apps/duolingo) |
| Blinkist | Short taste quiz | Varies by recording | Personalize loader | Trial timeline paywall; free daily summary remains | [Shotik](https://shotik.app/examples/blinkist) |

Runna also sells on the web. Paddle’s customer story quotes higher retention for web subscribers and faster pricing tests outside app-store review. [Paddle, Runna](https://www.paddle.com/customers/how-mobile-app-runna-monetized-on-the-web). RevenueCat’s Runna story is about in-app purchase infrastructure after an App Store rejection of a web checkout link. RepQuest is a web app, so checkout stays on the web. [RevenueCat, Runna](https://www.revenuecat.com/customers/runna)

Superwall documents onboarding as a flow that can place a paywall early, mid-flow, or at the end, after preference questions and a recommendation page. [Superwall onboarding flows](https://superwall.com/docs/dashboard/guides/using-superwall-for-onboarding-flows.md)

## Account timing we will follow

Two timings show up:

1. **Runna / BetterMe / Ladder:** account early, then the quiz.
2. **Cal AI:** quiz, loader, plan summary, then sign-up, then paywall.

RepQuest will follow the Cal AI order, which also matches the release brief: collect the training answers first, ask for an account so the plan can be saved, generate the plan, show a teaser, then ask for payment. Early account walls raise drop-off before the person has felt the product. Saving the plan is a concrete reason to create the account.

Guest answers stay in `localStorage` until sign-up. On sign-up, any guest training logs on this device move onto the new account.

## Screens we will borrow

1. Welcome with one promise and a start action. A sign-in link stays secondary.
2. Goal: first pull-up, muscle-up, handstand, planche, general strength, fat loss.
3. Short science interstitial: progressive overload, one sentence, continue.
4. Self-tests: max push-ups, pull-ups, dead hang, plank, wall handstand.
5. Social-proof interstitial that does not invent user counts. Copy stays about the method: a written plan beats an unstructured session.
6. Height, weight, age, sex, each with a one-line reason.
7. Injuries and limits, including an adaptive path already in the product.
8. Equipment: pull-up bar, dip bars, parallettes, rings, gym, or none.
9. Days per week, session length, preferred training days.
10. Other sports, such as running or MMA.
11. Motivation style, mapped onto the existing coach personas.
12. Coaching language: English, Hinglish, Hindi, Marathi, Tamil, Telugu, Bengali.
13. Voice coach on or off, and reminder time.
14. Projected-progress chart built from the self-tests and weekly days. The chart is a projection, labeled as one.
15. Account: Google or email and password.
16. Building-your-plan animation while the server actually generates the plan.
17. Teaser: week shape, first session, and why this plan matches the answers. Full sessions stay locked.
18. Hard paywall: monthly and yearly, optional trial timeline, price in rupees, cancel anytime, restore by signing in.

A progress bar stays visible after the welcome screen. Back returns to the previous answer.

## Psychology we will use, and the limit on each

| Tactic | Use in RepQuest | Limit |
| --- | --- | --- |
| Goal gradient | Progress bar and “step N of M” | Do not hide the remaining length |
| Commitment | One question per screen | Every question must change the plan |
| Labor illusion | Staged “building” copy tied to the answers | The wait covers real generation, stays under about 20 seconds, and falls back if the model fails |
| Specific plan reveal | Echo goal, days, equipment, and first session | Do not promise a skill date the plan cannot support |
| Trial timeline | Today, reminder day, charge day | Only if a trial is actually configured |
| Hard paywall | Full plan and training tools after checkout | Price, renewal, and cancel path stay visible. No fake countdown, no spin-the-wheel, no pre-checked upsell |

## Ethics guardrails

- Show the full price, billing period, and whether a trial converts to a paid plan.
- Do not use a fake timer, fake “only 2 spots left”, or a hidden close that still charges.
- Cancellation instructions live on the paywall and in the payments setup doc. Access continues until the paid period ends unless the provider says otherwise.
- Health answers stay on the account. The quiz says why height, weight, age, and injuries are asked.
- Do not invent testimonials, star ratings, or athlete counts.
- The current judge demo stays available behind `REPQUEST_GUEST_DEMO` so a public review build is not forced through checkout.
- Web checkout only. No Play Store or App Store billing in this release path.

## Claims used in the polished funnel

The hang and milestone screens do not cite a population study. A line such as “people who can hang 15 seconds usually get a first pull-up in 6 to 8 weeks” is not in the sources above, so the product does not say it.

What the funnel does say:

- A hang time is a starting measure for the first progressions.
- Later week numbers are plan checkpoints, labeled as projections, not promises.
- The labor-illusion wait shows the athlete’s own answers while the plan is generated. That follows Buell and Norton’s operational-transparency finding, and the wait stays inside the 6 to 8 second range requested for this release.

## What we will not copy

- Permission prompts before the first question.
- A 60-screen quiz. RepQuest stops once every plan input is collected.
- Discount wheels and exit offers that change the price after a decline.
- Soft-closing a hard paywall into the full product. The teaser is the free look; the plan is the paid product.

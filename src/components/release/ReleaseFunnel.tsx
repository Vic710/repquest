"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthPanel } from "@/components/release/AuthPanel";
import type { GeneratedPlan } from "@/lib/planGeneration";
import {
  DEFAULT_RELEASE_ANSWERS,
  RELEASE_EQUIPMENT,
  RELEASE_GOAL_LABELS,
  RELEASE_GOALS,
  RELEASE_INJURIES,
  RELEASE_SPORTS,
  RELEASE_STEP_IDS,
  RELEASE_WEEKDAYS,
  projectedProgress,
  type ReleaseOnboardingAnswers,
  type ReleaseStepId,
} from "@/lib/releaseOnboarding";
import type { PublicPricing } from "@/lib/pricing";

const STORAGE_KEY = "rq-release-answers";
const STEP_KEY = "rq-release-step";

const INJURY_LABELS = {
  none: "None",
  wrist: "Wrists",
  shoulder: "Shoulders",
  elbow: "Elbows",
  lower_back: "Lower back",
  knee: "Knees",
  adaptive: "Adaptive or seated training",
} as const;

const EQUIPMENT_LABELS = {
  none: "Bodyweight only",
  pullup_bar: "Pull-up bar",
  dip_bars: "Dip bars",
  parallettes: "Parallettes",
  rings: "Rings",
  gym: "Gym",
} as const;

const SPORT_LABELS = {
  none: "Just this plan",
  running: "Running",
  mma: "MMA",
  team_sport: "Team sport",
  other: "Other",
} as const;

const STEP_TITLES: Partial<Record<ReleaseStepId, string>> = {
  goal: "What are you training for?",
  pushups: "How many strict push-ups can you do now?",
  pullups: "How many pull-ups can you do now?",
  deadhang: "How long can you hang from a bar?",
  plank: "How long can you hold a plank?",
  handstand: "How long can you hold a wall handstand?",
  body: "A few body stats",
  injuries: "Any injuries or limits?",
  equipment: "What can you train with?",
  schedule: "When can you train?",
  sports: "Anything else in your week?",
  motivation: "How should the coach talk to you?",
  language: "Which coaching language?",
  voice: "Voice coach during sets?",
  reminder: "When should we remind you?",
};

function loadAnswers(): ReleaseOnboardingAnswers {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_RELEASE_ANSWERS;
    return { ...DEFAULT_RELEASE_ANSWERS, ...(JSON.parse(raw) as ReleaseOnboardingAnswers) };
  } catch {
    return DEFAULT_RELEASE_ANSWERS;
  }
}

export function ReleaseFunnel({
  signedIn,
  onUnlocked,
  onGuestDemo,
  guestDemo,
}: {
  signedIn: boolean;
  onUnlocked: () => void;
  onGuestDemo: () => void;
  guestDemo: boolean;
}) {
  const [step, setStep] = useState<ReleaseStepId>("welcome");
  const [answers, setAnswers] = useState<ReleaseOnboardingAnswers>(DEFAULT_RELEASE_ANSWERS);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [buildLabel, setBuildLabel] = useState("Reading your answers");
  const [interval, setInterval] = useState<"yearly" | "monthly">("yearly");
  const [pricing, setPricing] = useState<PublicPricing | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [checkoutReady, setCheckoutReady] = useState(false);
  const [languageLabel, setLanguageLabel] = useState("English");

  useEffect(() => {
    setAnswers(loadAnswers());
    const saved = window.localStorage.getItem(STEP_KEY) as ReleaseStepId | null;
    if (saved && RELEASE_STEP_IDS.includes(saved) && saved !== "building") setStep(saved);
    void fetch("/api/billing/status")
      .then((response) => response.json())
      .then((data: { pricing?: PublicPricing; checkoutReady?: boolean }) => {
        if (data.pricing) setPricing(data.pricing);
        setCheckoutReady(Boolean(data.checkoutReady));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(answers));
    window.localStorage.setItem(STEP_KEY, step);
  }, [answers, step]);

  const progressIndex = Math.max(0, RELEASE_STEP_IDS.indexOf(step));
  const progressTotal = RELEASE_STEP_IDS.length - 1;
  const chart = useMemo(() => projectedProgress(answers), [answers]);

  function go(next: ReleaseStepId) {
    setStep(next);
  }

  function back() {
    const index = RELEASE_STEP_IDS.indexOf(step);
    if (index > 0) setStep(RELEASE_STEP_IDS[index - 1]!);
  }

  async function buildPlan() {
    setStep("building");
    const labels = [
      "Reading your self-tests",
      "Matching equipment and injuries",
      "Placing sessions on your days",
      "Writing the first week",
    ];
    let i = 0;
    setBuildLabel(labels[0]!);
    const timer = window.setInterval(() => {
      i = Math.min(labels.length - 1, i + 1);
      setBuildLabel(labels[i]!);
    }, 700);
    const started = Date.now();
    try {
      const response = await fetch("/api/release/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      const data = (await response.json()) as { plan?: GeneratedPlan; error?: string };
      const wait = Math.max(0, 2400 - (Date.now() - started));
      if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
      if (!response.ok || !data.plan) {
        setPayError(data.error ?? "Could not build the plan.");
        setStep("account");
        return;
      }
      setPlan(data.plan);
      setStep("teaser");
    } finally {
      window.clearInterval(timer);
    }
  }

  async function startCheckout() {
    setPayError(null);
    const response = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ interval }),
    });
    const data = (await response.json()) as {
      error?: string;
      checkout?: { keyId: string; subscriptionId: string; name: string; description: string };
    };
    if (!response.ok || !data.checkout) {
      setPayError(data.error ?? "Checkout is not ready.");
      return;
    }
    await loadRazorpay();
    const RazorpayCtor = (window as unknown as { Razorpay?: new (options: Record<string, unknown>) => { open: () => void } }).Razorpay;
    if (!RazorpayCtor) {
      setPayError("Checkout could not load.");
      return;
    }
    const checkout = new RazorpayCtor({
      key: data.checkout.keyId,
      subscription_id: data.checkout.subscriptionId,
      name: data.checkout.name,
      description: data.checkout.description,
      handler: () => {
        window.setTimeout(() => onUnlocked(), 1200);
      },
    });
    checkout.open();
  }

  const choice = (selected: boolean) =>
    `flex min-h-[52px] w-full items-center rounded-xl border px-4 text-left text-sm font-semibold ${
      selected ? "border-[#ea580c]/50 bg-[#ea580c]/15 text-[#fdba74]" : "border-white/[0.08] bg-[#191918] text-[#f5f4f0]"
    }`;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-[#111110]" data-onboarding-step={step}>
      <header className="px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          {step !== "welcome" && step !== "building" ? (
            <button type="button" onClick={back} className="min-h-[44px] text-sm font-semibold text-[#9b9993]">
              Back
            </button>
          ) : (
            <span />
          )}
          <a href="/signin" className="min-h-[44px] text-sm font-semibold text-[#9b9993]">
            Sign in
          </a>
        </div>
        {step !== "welcome" ? (
          <div className="mt-2">
            <div className="mb-1 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-[#9b9993]">
              <span>Your plan</span>
              <span>
                {progressIndex}/{progressTotal}
              </span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-[#ea580c]" style={{ width: `${(progressIndex / progressTotal) * 100}%` }} />
            </div>
          </div>
        ) : null}
      </header>

      <div className="flex-1 overflow-y-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {step === "welcome" ? (
          <section className="py-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">RepQuest</p>
            <h1 className="mt-2 font-[family-name:var(--font-bebas)] text-4xl leading-tight text-[#f5f4f0]">
              A calisthenics plan built around your numbers.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#9b9993]">
              Answer a short set of training questions. We build the plan, then you choose monthly or yearly.
            </p>
            <button type="button" onClick={() => go("goal")} className="rq-btn-primary mt-8 min-h-[52px] w-full rounded-xl text-base font-bold">
              Start
            </button>
            {guestDemo ? (
              <button type="button" onClick={onGuestDemo} className="mt-3 min-h-[44px] w-full text-sm font-semibold text-[#9b9993]">
                Continue with the guest demo
              </button>
            ) : null}
          </section>
        ) : null}

        {step === "goal" ? (
          <Question title={STEP_TITLES.goal!}>
            {RELEASE_GOALS.map((goal) => (
              <button
                key={goal}
                type="button"
                className={choice(answers.goal === goal)}
                onClick={() => {
                  setAnswers((current) => ({ ...current, goal }));
                  go("science");
                }}
              >
                {RELEASE_GOAL_LABELS[goal]}
              </button>
            ))}
          </Question>
        ) : null}

        {step === "science" ? (
          <Interstitial
            kicker="Why this matters"
            title="Progress comes from repeatable sessions."
            body="A written plan that matches your current reps beats adding random volume. The next screens measure where you are today."
            onContinue={() => go("pushups")}
          />
        ) : null}

        {step === "pushups" ? (
          <NumberStep title={STEP_TITLES.pushups!} value={answers.maxPushups} unit="reps" onChange={(maxPushups) => setAnswers((c) => ({ ...c, maxPushups }))} onContinue={() => go("pullups")} />
        ) : null}
        {step === "pullups" ? (
          <NumberStep title={STEP_TITLES.pullups!} value={answers.maxPullups} unit="reps" onChange={(maxPullups) => setAnswers((c) => ({ ...c, maxPullups }))} onContinue={() => go("deadhang")} />
        ) : null}
        {step === "deadhang" ? (
          <NumberStep title={STEP_TITLES.deadhang!} value={answers.deadHangSec} unit="seconds" onChange={(deadHangSec) => setAnswers((c) => ({ ...c, deadHangSec }))} onContinue={() => go("plank")} />
        ) : null}
        {step === "plank" ? (
          <NumberStep title={STEP_TITLES.plank!} value={answers.plankSec} unit="seconds" onChange={(plankSec) => setAnswers((c) => ({ ...c, plankSec }))} onContinue={() => go("handstand")} />
        ) : null}
        {step === "handstand" ? (
          <NumberStep title={STEP_TITLES.handstand!} value={answers.wallHandstandSec} unit="seconds" onChange={(wallHandstandSec) => setAnswers((c) => ({ ...c, wallHandstandSec }))} onContinue={() => go("proof")} />
        ) : null}

        {step === "proof" ? (
          <Interstitial
            kicker="How the plan is built"
            title="Your answers set the starting dose."
            body="Push-ups, pull-ups, hang, plank, and handstand tell us which progressions to start with. Nothing here is a public ranking."
            onContinue={() => go("body")}
          />
        ) : null}

        {step === "body" ? (
          <Question title={STEP_TITLES.body!}>
            <p className="text-sm text-[#9b9993]">Height, weight, age, and sex help scale volume. They stay on your account.</p>
            <NumberField label="Height (cm)" value={answers.heightCm} onChange={(heightCm) => setAnswers((c) => ({ ...c, heightCm }))} />
            <NumberField label="Weight (kg)" value={answers.weightKg} onChange={(weightKg) => setAnswers((c) => ({ ...c, weightKg }))} />
            <NumberField label="Age" value={answers.age} onChange={(age) => setAnswers((c) => ({ ...c, age }))} />
            <div className="grid grid-cols-3 gap-2">
              {(["female", "male", "prefer_not"] as const).map((sex) => (
                <button key={sex} type="button" className={choice(answers.sex === sex)} onClick={() => setAnswers((c) => ({ ...c, sex }))}>
                  {sex === "prefer_not" ? "Skip" : sex === "female" ? "Female" : "Male"}
                </button>
              ))}
            </div>
            <ContinueButton onClick={() => go("injuries")} />
          </Question>
        ) : null}

        {step === "injuries" ? (
          <Question title={STEP_TITLES.injuries!}>
            {RELEASE_INJURIES.map((injury) => (
              <button
                key={injury}
                type="button"
                className={choice(answers.injuries.includes(injury))}
                onClick={() =>
                  setAnswers((current) => ({
                    ...current,
                    injuries: injury === "none" ? ["none"] : toggle(current.injuries.filter((item) => item !== "none"), injury),
                  }))
                }
              >
                {INJURY_LABELS[injury]}
              </button>
            ))}
            <ContinueButton onClick={() => go("equipment")} />
          </Question>
        ) : null}

        {step === "equipment" ? (
          <Question title={STEP_TITLES.equipment!}>
            {RELEASE_EQUIPMENT.map((item) => (
              <button
                key={item}
                type="button"
                className={choice(answers.equipment.includes(item))}
                onClick={() =>
                  setAnswers((current) => ({
                    ...current,
                    equipment: item === "none" ? ["none"] : toggle(current.equipment.filter((entry) => entry !== "none"), item),
                  }))
                }
              >
                {EQUIPMENT_LABELS[item]}
              </button>
            ))}
            <ContinueButton onClick={() => go("schedule")} />
          </Question>
        ) : null}

        {step === "schedule" ? (
          <Question title={STEP_TITLES.schedule!}>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Days per week</p>
            <div className="grid grid-cols-5 gap-2">
              {[2, 3, 4, 5, 6].map((days) => (
                <button key={days} type="button" className={choice(answers.daysPerWeek === days)} onClick={() => setAnswers((c) => ({ ...c, daysPerWeek: days }))}>
                  {days}
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Session length</p>
            <div className="grid grid-cols-3 gap-2">
              {[15, 30, 45].map((minutes) => (
                <button key={minutes} type="button" className={choice(answers.sessionMinutes === minutes)} onClick={() => setAnswers((c) => ({ ...c, sessionMinutes: minutes }))}>
                  {minutes} min
                </button>
              ))}
            </div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Preferred days</p>
            <div className="grid grid-cols-4 gap-2">
              {RELEASE_WEEKDAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  className={choice(answers.trainingDays.includes(day))}
                  onClick={() => setAnswers((c) => ({ ...c, trainingDays: toggle(c.trainingDays, day) }))}
                >
                  {day.toUpperCase()}
                </button>
              ))}
            </div>
            <ContinueButton onClick={() => go("sports")} />
          </Question>
        ) : null}

        {step === "sports" ? (
          <Question title={STEP_TITLES.sports!}>
            {RELEASE_SPORTS.map((sport) => (
              <button
                key={sport}
                type="button"
                className={choice(answers.otherSports.includes(sport))}
                onClick={() =>
                  setAnswers((current) => ({
                    ...current,
                    otherSports: sport === "none" ? ["none"] : toggle(current.otherSports.filter((item) => item !== "none"), sport),
                  }))
                }
              >
                {SPORT_LABELS[sport]}
              </button>
            ))}
            <ContinueButton onClick={() => go("motivation")} />
          </Question>
        ) : null}

        {step === "motivation" ? (
          <Question title={STEP_TITLES.motivation!}>
            {(
              [
                ["encouraging", "Supportive"],
                ["drill_sergeant", "Strict"],
                ["gym_bro", "Hype"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={choice(answers.motivation === id)}
                onClick={() => {
                  setAnswers((c) => ({ ...c, motivation: id }));
                  go("language");
                }}
              >
                {label}
              </button>
            ))}
          </Question>
        ) : null}

        {step === "language" ? (
          <Question title={STEP_TITLES.language!}>
            {(
              [
                ["en-IN", "English"],
                ["en-IN", "Hinglish"],
                ["hi-IN", "Hindi"],
                ["mr-IN", "Marathi"],
                ["ta-IN", "Tamil"],
                ["te-IN", "Telugu"],
                ["bn-IN", "Bengali"],
              ] as const
            ).map(([code, label]) => (
              <button
                key={label}
                type="button"
                className={choice(languageLabel === label)}
                onClick={() => {
                  setLanguageLabel(label);
                  setAnswers((c) => ({ ...c, language: code }));
                  go("voice");
                }}
              >
                {label}
              </button>
            ))}
          </Question>
        ) : null}

        {step === "voice" ? (
          <Question title={STEP_TITLES.voice!}>
            <button type="button" className={choice(answers.voiceCoach)} onClick={() => { setAnswers((c) => ({ ...c, voiceCoach: true })); go("reminder"); }}>
              On. Speak cues in my language.
            </button>
            <button type="button" className={choice(!answers.voiceCoach)} onClick={() => { setAnswers((c) => ({ ...c, voiceCoach: false })); go("reminder"); }}>
              Off. Keep sessions quiet.
            </button>
          </Question>
        ) : null}

        {step === "reminder" ? (
          <Question title={STEP_TITLES.reminder!}>
            <input
              type="time"
              value={answers.reminderTime}
              onChange={(event) => setAnswers((c) => ({ ...c, reminderTime: event.target.value || "19:00" }))}
              className="min-h-[52px] w-full rounded-xl border border-white/[0.08] bg-[#191918] px-3 text-[#f5f4f0]"
            />
            <ContinueButton onClick={() => go("progress")} />
          </Question>
        ) : null}

        {step === "progress" ? (
          <Question title="Projected training score">
            <p className="text-sm text-[#9b9993]">
              A simple projection from your self-tests and {answers.daysPerWeek} days a week. It is a guide, not a promise.
            </p>
            <div className="mt-4 flex h-40 items-end gap-2">
              {chart.map((point) => {
                const max = Math.max(...chart.map((entry) => entry.score), 1);
                const height = Math.max(16, Math.round((point.score / max) * 120));
                return (
                  <div key={point.week} className="flex flex-1 flex-col items-center gap-2">
                    <div className="w-full rounded-t-md bg-[#ea580c]" style={{ height }} />
                    <span className="text-[10px] text-[#9b9993]">W{point.week}</span>
                  </div>
                );
              })}
            </div>
            <ContinueButton label={signedIn ? "Build my plan" : "Save and continue"} onClick={() => go("account")} />
          </Question>
        ) : null}

        {step === "account" ? (
          <Question title="Save your plan">
            <p className="text-sm text-[#9b9993]">Create an account so the plan and later logs stay with you.</p>
            {signedIn ? (
              <ContinueButton label="Build my plan" onClick={() => void buildPlan()} />
            ) : (
              <AuthPanel mode="signup" submitLabel="Create account" onSignedIn={() => void buildPlan()} />
            )}
          </Question>
        ) : null}

        {step === "building" ? (
          <section className="py-16 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">Building your plan</p>
            <h1 className="mt-3 font-[family-name:var(--font-bebas)] text-4xl text-[#f5f4f0]">{buildLabel}</h1>
            <div className="mx-auto mt-8 h-1 w-48 overflow-hidden rounded-full bg-white/10">
              <div className="h-full w-2/3 animate-pulse bg-[#ea580c]" />
            </div>
          </section>
        ) : null}

        {step === "teaser" && plan ? (
          <Question title={plan.title}>
            <p className="text-sm leading-relaxed text-[#9b9993]">{plan.summary}</p>
            <ul className="space-y-2">
              {plan.why.map((line) => (
                <li key={line} className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-3 text-sm text-[#f5f4f0]">
                  {line}
                </li>
              ))}
            </ul>
            <div className="rounded-xl border border-white/[0.08] bg-[#191918] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">First session</p>
              <ul className="mt-2 space-y-1 text-sm text-[#f5f4f0]">
                {plan.firstSession.map((block) => (
                  <li key={block}>{block}</li>
                ))}
              </ul>
            </div>
            <p className="text-sm text-[#9b9993]">The rest of the week stays locked until the plan is active.</p>
            <ContinueButton label="See plans" onClick={() => go("paywall")} />
          </Question>
        ) : null}

        {step === "paywall" ? (
          <Question title="Start the full plan">
            <p className="text-sm text-[#9b9993]">
              {pricing
                ? `${pricing.yearlyLabel} a year or ${pricing.monthlyLabel} a month. Cancel anytime. Access stays until the paid period ends.`
                : "Price loads from the current plan settings."}
            </p>
            {pricing && pricing.trialDays > 0 ? (
              <ol className="space-y-2 text-sm text-[#f5f4f0]">
                <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-3">Today: trial starts, full plan unlocks.</li>
                <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-3">
                  Day {Math.max(1, pricing.trialDays - 2)}: reminder before the trial ends.
                </li>
                <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-3">
                  Day {pricing.trialDays}: {interval === "yearly" ? pricing.yearlyLabel : pricing.monthlyLabel} is charged unless you cancel.
                </li>
              </ol>
            ) : null}
            <button type="button" className={choice(interval === "yearly")} onClick={() => setInterval("yearly")}>
              Yearly {pricing ? `· ${pricing.yearlyLabel} · ${pricing.yearlyMonthlyLabel}/mo` : ""}
            </button>
            <button type="button" className={choice(interval === "monthly")} onClick={() => setInterval("monthly")}>
              Monthly {pricing ? `· ${pricing.monthlyLabel}` : ""}
            </button>
            {payError ? <p className="text-sm text-[#f5f4f0]">{payError}</p> : null}
            <button type="button" onClick={() => void startCheckout()} className="rq-btn-primary min-h-[52px] w-full rounded-xl text-base font-bold">
              {checkoutReady ? "Continue to payment" : "Payment setup pending"}
            </button>
            <p className="text-xs leading-relaxed text-[#9b9993]">
              Web checkout only. No app-store billing. You can cancel from your account after purchase.
            </p>
          </Question>
        ) : null}
      </div>
    </div>
  );
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3 py-4">
      <h1 className="font-[family-name:var(--font-bebas)] text-3xl leading-tight text-[#f5f4f0]">{title}</h1>
      {children}
    </section>
  );
}

function Interstitial({
  kicker,
  title,
  body,
  onContinue,
}: {
  kicker: string;
  title: string;
  body: string;
  onContinue: () => void;
}) {
  return (
    <section className="py-8">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">{kicker}</p>
      <h1 className="mt-2 font-[family-name:var(--font-bebas)] text-4xl leading-tight text-[#f5f4f0]">{title}</h1>
      <p className="mt-3 text-sm leading-relaxed text-[#9b9993]">{body}</p>
      <ContinueButton onClick={onContinue} />
    </section>
  );
}

function NumberStep({
  title,
  value,
  unit,
  onChange,
  onContinue,
}: {
  title: string;
  value: number;
  unit: string;
  onChange: (value: number) => void;
  onContinue: () => void;
}) {
  return (
    <Question title={title}>
      <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#191918] px-4 py-4">
        <button type="button" className="min-h-[44px] min-w-[44px] text-2xl text-[#f5f4f0]" onClick={() => onChange(Math.max(0, value - 1))}>
          −
        </button>
        <p className="font-[family-name:var(--font-bebas)] text-5xl text-[#f5f4f0]">
          {value}
          <span className="ml-2 text-lg text-[#9b9993]">{unit}</span>
        </p>
        <button type="button" className="min-h-[44px] min-w-[44px] text-2xl text-[#f5f4f0]" onClick={() => onChange(value + 1)}>
          +
        </button>
      </div>
      <ContinueButton onClick={onContinue} />
    </Question>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <label className="block text-xs font-semibold text-[#9b9993]">
      {label}
      <input
        type="number"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 min-h-[48px] w-full rounded-xl border border-white/[0.08] bg-[#191918] px-3 text-sm text-[#f5f4f0]"
      />
    </label>
  );
}

function ContinueButton({ onClick, label = "Continue" }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} className="rq-btn-primary mt-2 min-h-[52px] w-full rounded-xl text-base font-bold">
      {label}
    </button>
  );
}

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

function loadRazorpay(): Promise<void> {
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("razorpay"));
    document.body.appendChild(script);
  });
}

"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AuthPanel } from "@/components/release/AuthPanel";
import { BarMark, CheckMark, LockMark, TargetMark } from "@/components/release/ReleaseMarks";
import type { GeneratedPlan } from "@/lib/planGeneration";
import {
  buildChecklist,
  hangInterstitial,
  milestoneForGoal,
  projectedProgress,
  skillPathForGoal,
  teaserWeeks,
  trainingDayLabels,
} from "@/lib/releaseFunnelModel";
import {
  DEFAULT_RELEASE_ANSWERS,
  RELEASE_EQUIPMENT,
  RELEASE_GOAL_LABELS,
  RELEASE_GOALS,
  RELEASE_INJURIES,
  RELEASE_SPORTS,
  RELEASE_STEP_IDS,
  RELEASE_WEEKDAYS,
  type ReleaseOnboardingAnswers,
  type ReleaseStepId,
} from "@/lib/releaseOnboarding";
import type { PublicPricing } from "@/lib/pricing";
import {
  clearFunnelDraft,
  clearFunnelStorage,
  readFunnelDraft,
  restoreFunnel,
  writeFunnelDraft,
  writeFunnelPosition,
  type RestoredFunnel,
  type ServerFunnelPlan,
} from "@/lib/releaseFunnelStorage";

const BUILD_MS = 7000;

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

export function ReleaseFunnel({
  signedIn,
  userId = null,
  displayName,
  onUnlocked,
  onGuestDemo,
  guestDemo,
}: {
  signedIn: boolean;
  userId?: string | null;
  displayName?: string | null;
  onUnlocked: () => void;
  onGuestDemo: () => void;
  guestDemo: boolean;
}) {
  const [step, setStep] = useState<ReleaseStepId>("welcome");
  const [answers, setAnswers] = useState<ReleaseOnboardingAnswers>(DEFAULT_RELEASE_ANSWERS);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [interval, setInterval] = useState<"yearly" | "monthly" | "intro">("yearly");
  const [introAvailable, setIntroAvailable] = useState(false);
  const [pricing, setPricing] = useState<PublicPricing | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [checkoutReady, setCheckoutReady] = useState(false);
  const [billingMode, setBillingMode] = useState<"orders" | "subscriptions">("orders");
  const [paying, setPaying] = useState(false);
  const [languageLabel, setLanguageLabel] = useState("English");
  const [buildIndex, setBuildIndex] = useState(0);
  const [buildPercent, setBuildPercent] = useState(0);
  const [athleteName, setAthleteName] = useState(displayName?.trim() || "");

  const [restored, setRestored] = useState(false);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [restoreError, setRestoreError] = useState(false);
  const [savedOnServer, setSavedOnServer] = useState(false);
  const [revising, setRevising] = useState(false);
  const ownerId = useRef<string | null>(userId);
  const pendingBuild = useRef<RestoredFunnel | null>(null);
  const unlocked = useRef(onUnlocked);
  useEffect(() => {
    unlocked.current = onUnlocked;
  }, [onUnlocked]);

  useEffect(() => {
    // Restore only after mount so the server render and first client render match.
    let cancelled = false;
    const apply = (server: ServerFunnelPlan | null) => {
      if (cancelled) return;
      const result = restoreFunnel({ signedIn, userId, server });
      if (result.step === "app") {
        unlocked.current();
        return;
      }
      setAnswers(result.answers);
      setStep(result.step);
      setPlan(result.plan);
      setLanguageLabel(result.languageLabel);
      setSavedOnServer(result.savedOnServer);
      setRevising(result.revising);
      if (result.resumeBuilding) pendingBuild.current = result;
      setRestored(true);
    };
    queueMicrotask(() => {
      if (cancelled) return;
      if (!signedIn) {
        apply(null);
        return;
      }
      void fetch("/api/release/plan", { cache: "no-store" })
        .then(async (response) => {
          if (response.status === 404) {
            apply(null);
            return;
          }
          if (!response.ok) throw new Error("Could not restore plan");
          apply((await response.json()) as ServerFunnelPlan);
        })
        .catch(() => {
          if (!cancelled) setRestoreError(true);
        });
    });
    return () => {
      cancelled = true;
    };
  }, [signedIn, userId, restoreAttempt]);

  useEffect(() => {
    void fetch("/api/billing/status")
      .then((response) => response.json())
      .then((data: { pricing?: PublicPricing; checkoutReady?: boolean; billingMode?: string; introAvailable?: boolean }) => {
        if (data.pricing) setPricing(data.pricing);
        setCheckoutReady(Boolean(data.checkoutReady));
        if (data.billingMode === "subscriptions") setBillingMode("subscriptions");
        if (data.introAvailable) {
          setIntroAvailable(true);
          setInterval("intro");
        }
      })
      .catch(() => undefined);
    void fetch("/api/auth/me")
      .then((response) => response.json())
      .then((data: { user?: { displayName?: string } | null }) => {
        if (data.user?.displayName) setAthleteName(data.user.displayName);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!restored) return;
    if (savedOnServer) {
      clearFunnelDraft();
      if (step === "teaser" || step === "paywall") {
        writeFunnelPosition(step, ownerId.current, languageLabel);
      }
      return;
    }
    if (step === "welcome" && !readFunnelDraft()) {
      return;
    }
    writeFunnelDraft({ step, answers, languageLabel, userId: ownerId.current, revising });
  }, [answers, step, languageLabel, restored, savedOnServer, revising]);

  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector("[data-funnel-scroll]")?.scrollTo({ top: 0 });
  }, [step]);

  const progressIndex = Math.max(0, RELEASE_STEP_IDS.indexOf(step));
  const progressTotal = RELEASE_STEP_IDS.length - 1;
  const chart = useMemo(() => projectedProgress(answers), [answers]);
  const checklist = useMemo(() => buildChecklist(answers, languageLabel), [answers, languageLabel]);
  const hangCopy = useMemo(() => hangInterstitial(answers), [answers]);
  const milestone = useMemo(() => milestoneForGoal(answers), [answers]);
  const skillPath = useMemo(() => skillPathForGoal(answers), [answers]);
  const weeks = useMemo(() => teaserWeeks(answers), [answers]);

  function go(next: ReleaseStepId) {
    setStep(next);
  }

  function back() {
    if (step === "teaser") {
      setSavedOnServer(false);
      setRevising(true);
      setStep("progress");
      return;
    }
    const index = RELEASE_STEP_IDS.indexOf(step);
    if (index > 0) setStep(RELEASE_STEP_IDS[index - 1]!);
  }

  async function buildPlan(override?: ReleaseOnboardingAnswers) {
    const input = override ?? answers;
    setSavedOnServer(false);
    // Persist before the request so a reload during generation keeps the answers.
    writeFunnelDraft({
      step: "building",
      answers: input,
      languageLabel,
      userId: ownerId.current,
      revising: false,
    });
    setRevising(false);
    setStep("building");
    setBuildIndex(0);
    setBuildPercent(4);
    const started = Date.now();
    const tick = window.setInterval(() => {
      const elapsed = Date.now() - started;
      const ratio = Math.min(1, elapsed / BUILD_MS);
      setBuildPercent(Math.max(4, Math.round(ratio * 100)));
      setBuildIndex(Math.min(checklist.length - 1, Math.floor(ratio * checklist.length)));
    }, 120);
    try {
      const response = await fetch("/api/release/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: input }),
      });
      const data = (await response.json()) as { plan?: GeneratedPlan; error?: string; userId?: string };
      const wait = Math.max(0, BUILD_MS - (Date.now() - started));
      if (wait > 0) await new Promise((resolve) => window.setTimeout(resolve, wait));
      if (!response.ok || !data.plan) {
        setPayError(data.error ?? "Could not build the plan.");
        setStep("account");
        return;
      }
      setBuildPercent(100);
      setBuildIndex(checklist.length - 1);
      ownerId.current = data.userId ?? ownerId.current;
      clearFunnelDraft();
      writeFunnelPosition("teaser", ownerId.current, languageLabel);
      setSavedOnServer(true);
      setRevising(false);
      setPlan(data.plan);
      setStep("teaser");
      void fetch("/api/auth/me")
        .then((me) => me.json())
        .then((payload: { user?: { displayName?: string } | null }) => {
          if (payload.user?.displayName) setAthleteName(payload.user.displayName);
        })
        .catch(() => undefined);
    } catch {
      setPayError("Could not build the plan. Your answers are saved; try again.");
      setStep("account");
    } finally {
      window.clearInterval(tick);
    }
  }

  const resumeBuildRef = useRef(buildPlan);
  useEffect(() => {
    resumeBuildRef.current = buildPlan;
  });
  useEffect(() => {
    if (!restored || !pendingBuild.current) return;
    const pending = pendingBuild.current;
    pendingBuild.current = null;
    void resumeBuildRef.current(pending.answers);
  }, [restored]);

  async function startCheckout() {
    setPayError(null);
    setPaying(true);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interval }),
      });
      const data = (await response.json()) as {
        error?: string;
        checkout?: {
          mode?: "order" | "subscription";
          keyId: string;
          subscriptionId: string | null;
          orderId: string | null;
          amountPaise: number;
          currency: string;
          name: string;
          description: string;
          prefillEmail?: string;
        };
      };
      if (!response.ok || !data.checkout) {
        setPayError(data.error ?? "Checkout is not ready.");
        setPaying(false);
        return;
      }
      await loadRazorpay();
      type RazorpayInstance = { open: () => void; on: (event: string, cb: (response: unknown) => void) => void };
      const RazorpayCtor = (window as unknown as { Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance }).Razorpay;
      if (!RazorpayCtor) {
        setPayError("Checkout could not load. Check your connection and try again.");
        setPaying(false);
        return;
      }
      const session = data.checkout;
      const isOrder = session.mode !== "subscription";
      let failed = false;
      const options: Record<string, unknown> = {
        key: session.keyId,
        name: session.name,
        description: session.description,
        prefill: session.prefillEmail ? { email: session.prefillEmail } : undefined,
        theme: { color: "#ea580c" },
        handler: (result: Record<string, string>) => {
          if (!isOrder) {
            window.setTimeout(() => onUnlocked(), 1200);
            return;
          }
          void confirmOrder(result);
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            if (!failed) setPayError("Payment cancelled. You have not been charged. Choose a plan to try again.");
          },
        },
      };
      if (isOrder) {
        options.order_id = session.orderId;
        options.amount = session.amountPaise;
        options.currency = session.currency;
      } else {
        options.subscription_id = session.subscriptionId;
      }
      const checkout = new RazorpayCtor(options);
      checkout.on("payment.failed", () => {
        failed = true;
        setPaying(false);
        setPayError("Payment failed. You have not been charged for this pass. Try again or use another method.");
      });
      checkout.open();
    } catch {
      setPayError("Checkout could not start. Check your connection and try again.");
      setPaying(false);
    }
  }

  async function confirmOrder(result: Record<string, string>) {
    try {
      const response = await fetch("/api/billing/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_order_id: result.razorpay_order_id,
          razorpay_payment_id: result.razorpay_payment_id,
          razorpay_signature: result.razorpay_signature,
        }),
      });
      const data = (await response.json()) as { premium?: boolean; error?: string };
      if (response.ok && data.premium) {
        clearFunnelStorage();
        onUnlocked();
        return;
      }
      setPayError(data.error ?? "We could not confirm this payment. Try again.");
    } catch {
      setPayError("We could not confirm this payment. Check your connection and try again.");
    } finally {
      setPaying(false);
    }
  }

  const choice = (selected: boolean) =>
    `flex min-h-[52px] w-full items-center gap-3 rounded-xl border px-4 text-left text-sm font-semibold ${
      selected ? "border-[#ea580c]/50 bg-[#ea580c]/15 text-[#fdba74]" : "border-white/[0.08] bg-[#191918] text-[#f5f4f0]"
    }`;

  const showIntro = introAvailable && billingMode === "orders" && Boolean(pricing?.intro.enabled);
  const name = athleteName || "Athlete";
  const goalLabel = RELEASE_GOAL_LABELS[answers.goal];

  if (!restored) {
    return (
      <main className="min-h-dvh bg-[#111110]" data-onboarding-restoring>
        {restoreError ? (
          <div className="mx-auto max-w-md px-4 py-12 text-sm text-[#f5f4f0]">
            <p>Your saved plan could not be loaded.</p>
            <button
              type="button"
              className="mt-3 min-h-[44px] rounded-xl border border-white/15 px-4"
              onClick={() => {
                setRestoreError(false);
                setRestoreAttempt((value) => value + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : null}
      </main>
    );
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col overflow-hidden bg-[#111110]" data-onboarding-step={step}>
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
              <div className="h-full bg-[#ea580c] transition-[width] duration-300" style={{ width: `${(progressIndex / progressTotal) * 100}%` }} />
            </div>
          </div>
        ) : null}
      </header>

      <div data-funnel-scroll className="flex-1 overflow-y-auto px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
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
                <TargetMark className="shrink-0 text-[#ea580c]" />
                {RELEASE_GOAL_LABELS[goal]}
              </button>
            ))}
          </Question>
        ) : null}

        {step === "science" ? (
          <Interstitial
            kicker="Why this matters"
            title={`${goalLabel} starts from repeatable sessions.`}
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
          <Interstitial kicker="From your numbers" title={hangCopy.title} body={hangCopy.body} onContinue={() => go("body")} />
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
                <BarMark className="shrink-0 text-[#ea580c]" />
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
          <section className="py-8">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">Building your plan</p>
            <div className="mt-4 flex items-end justify-between">
              <h1 className="font-[family-name:var(--font-bebas)] text-4xl text-[#f5f4f0]">Matching your answers</h1>
              <p className="font-[family-name:var(--font-bebas)] text-4xl text-[#ea580c]">{buildPercent}%</p>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-[#ea580c] transition-[width] duration-150" style={{ width: `${buildPercent}%` }} />
            </div>
            <ul className="mt-6 space-y-2">
              {checklist.map((line, index) => {
                const done = index < buildIndex || buildPercent === 100;
                const active = index === buildIndex && buildPercent < 100;
                return (
                  <li
                    key={line}
                    className={`flex items-start gap-3 rounded-xl border px-3 py-3 text-sm ${
                      done || active
                        ? "border-white/[0.08] bg-[#191918] text-[#f5f4f0]"
                        : "border-transparent text-[#9b9993]"
                    }`}
                  >
                    <span className={`mt-0.5 ${done ? "text-[#2e9e5b]" : "text-[#9b9993]"}`}>
                      {done ? <CheckMark /> : <span className="block h-[18px] w-[18px] rounded-full border border-white/20" />}
                    </span>
                    <span className={active ? "animate-pulse" : undefined}>{line}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {step === "teaser" && plan ? (
          <section className="space-y-4 py-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">Built for {name}</p>
            <h1 className="font-[family-name:var(--font-bebas)] text-4xl leading-tight text-[#f5f4f0]">
              {goalLabel} plan
            </h1>
            <p className="text-sm leading-relaxed text-[#9b9993]">
              {answers.maxPushups} push-ups, {answers.maxPullups} pull-ups, {answers.deadHangSec}s hang. {answers.daysPerWeek} days, {answers.sessionMinutes} minutes.
            </p>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">This week</p>
              <div className="grid grid-cols-7 gap-1">
                {RELEASE_WEEKDAYS.map((day) => {
                  const on = answers.trainingDays.includes(day);
                  return (
                    <div
                      key={day}
                      className={`rounded-lg px-1 py-2 text-center text-[10px] font-semibold ${
                        on ? "bg-[#ea580c] text-white" : "bg-[#191918] text-[#9b9993]"
                      }`}
                    >
                      {day.toUpperCase()}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#191918] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Checkpoint</p>
              <p className="mt-1 text-sm font-semibold text-[#f5f4f0]">{milestone.label}</p>
              <p className="mt-1 text-xs text-[#9b9993]">{milestone.note}</p>
              <div className="mt-3 flex h-16 items-end gap-1">
                {chart.map((point) => {
                  const max = Math.max(...chart.map((entry) => entry.score), 1);
                  return (
                    <div
                      key={point.week}
                      className={`flex-1 rounded-t-sm ${point.week === milestone.week || (milestone.week > 8 && point.week === 8) ? "bg-[#ea580c]" : "bg-white/15"}`}
                      style={{ height: `${Math.max(18, Math.round((point.score / max) * 100))}%` }}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Skill path</p>
              <ol className="space-y-2">
                {skillPath.map((node, index) => (
                  <li key={node.id} className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-3">
                    <span className="text-sm text-[#f5f4f0]">
                      {index + 1}. {node.name}
                    </span>
                    <span className="rounded-md bg-[#ea580c]/15 px-2 py-1 text-xs font-semibold text-[#fdba74]">{node.grade}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="space-y-2">
              {weeks.map((week) => (
                <div
                  key={week.week}
                  className={`rounded-xl border border-white/[0.08] bg-[#191918] p-3 ${week.locked ? "opacity-60 blur-[1.5px]" : ""}`}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-semibold text-[#f5f4f0]">Week {week.week}</p>
                    {week.locked ? <LockMark className="text-[#9b9993]" /> : null}
                  </div>
                  <p className="mt-1 text-xs text-[#9b9993]">
                    {week.locked ? "Locked until the plan is active" : `${trainingDayLabels(answers).join(" · ")} · ${plan.firstSession[0]}`}
                  </p>
                </div>
              ))}
            </div>
            <ContinueButton label="See plans" onClick={() => go("paywall")} />
          </section>
        ) : null}

        {step === "paywall" ? (
          <section className="space-y-2 py-3">
            <h1 className="font-[family-name:var(--font-bebas)] text-3xl leading-tight text-[#f5f4f0]">
              {name}, your {goalLabel.toLowerCase()} plan is ready.
            </h1>
            <ul className="space-y-1.5 text-sm text-[#f5f4f0]">
              <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-2">
                Voice coach in {languageLabel}
              </li>
              <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-2">Form checker with spoken cues</li>
              <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-2">
                Plan that respects your equipment and limits
              </li>
              <li className="rounded-xl border border-white/[0.08] bg-[#191918] px-3 py-2">
                {answers.daysPerWeek} sessions a week, {answers.sessionMinutes} minutes
              </li>
            </ul>
            {billingMode === "subscriptions" && pricing && pricing.trialDays > 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#191918] p-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">How the trial works</p>
                <ol className="mt-2 space-y-2">
                  {[
                    ["Today", "Trial starts. Full plan unlocks."],
                    [`Day ${Math.max(1, pricing.trialDays - 2)}`, "Reminder before the trial ends."],
                    [`Day ${pricing.trialDays}`, `${interval === "yearly" ? pricing.yearlyLabel : pricing.monthlyLabel} is charged unless you cancel.`],
                  ].map(([when, copy]) => (
                    <li key={when} className="flex gap-3">
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#ea580c]" />
                      <span>
                        <span className="block text-sm font-semibold text-[#f5f4f0]">{when}</span>
                        <span className="text-xs text-[#9b9993]">{copy}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
            {showIntro ? (
              <button
                type="button"
                aria-pressed={interval === "intro"}
                className={`${choice(interval === "intro")} flex-col items-stretch gap-1 py-3`}
                onClick={() => setInterval("intro")}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="text-base">
                    First {pricing!.intro.days} days · {pricing!.intro.priceLabel}
                  </span>
                  <span className="rounded-md bg-[#ea580c] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Starter offer</span>
                </span>
                <span className="text-xs font-normal text-[#9b9993]">
                  One-time payment. Full plan for {pricing!.intro.days} days. Once per account.
                </span>
              </button>
            ) : null}
            <button type="button" aria-pressed={interval === "yearly"} className={`${choice(interval === "yearly")} justify-between`} onClick={() => setInterval("yearly")}>
              <span>
                {billingMode === "orders" ? "Yearly pass" : "Yearly"}{" "}
                {pricing ? `· ${pricing.yearlyLabel} · ${pricing.yearlyMonthlyLabel}/mo` : ""}
              </span>
              <span className="rounded-md bg-[#ea580c] px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Best value</span>
            </button>
            <button type="button" aria-pressed={interval === "monthly"} className={choice(interval === "monthly")} onClick={() => setInterval("monthly")}>
              {billingMode === "orders" ? "Monthly pass" : "Monthly"} {pricing ? `· ${pricing.monthlyLabel}` : ""}
            </button>
            <p className="text-sm text-[#9b9993]">
              {pricing
                ? billingMode !== "orders"
                  ? `${pricing.yearlyLabel} a year or ${pricing.monthlyLabel} a month. Cancel anytime. Access stays until the paid period ends.`
                  : interval === "intro" && showIntro
                    ? `After ${pricing.intro.days} days, access ends. Nothing renews or charges automatically. If you want to keep going, choose a monthly pass (${pricing.monthlyLabel}) or yearly pass (${pricing.yearlyLabel}).`
                    : `One-time payment: ${pricing.yearlyLabel} for 365 days or ${pricing.monthlyLabel} for 30 days. No auto-renewal.`
                : "Price loads from the current plan settings."}
            </p>
            {payError ? (
              <p role="alert" className="rounded-xl border border-[#ea580c]/40 bg-[#ea580c]/10 px-3 py-2 text-sm text-[#fdba74]">
                {payError}
              </p>
            ) : null}
            <button
              type="button"
              disabled={paying}
              onClick={() => void startCheckout()}
              className="rq-btn-primary min-h-[52px] w-full rounded-xl text-base font-bold disabled:opacity-60"
            >
              {paying
                ? "Opening payment"
                : !checkoutReady
                  ? "Payment setup pending"
                  : interval === "intro" && showIntro && pricing
                    ? `Start ${pricing.intro.days} days for ${pricing.intro.priceLabel}`
                    : "Continue to payment"}
            </button>
            <p className="text-xs leading-relaxed text-[#9b9993]">
              {billingMode === "orders"
                ? "Web checkout only. Paid securely through Razorpay. No countdown, no hidden fee."
                : "Web checkout only. Cancel from your account after purchase. No countdown, no hidden fee."}
            </p>
          </section>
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

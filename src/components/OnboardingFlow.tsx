"use client";

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { WALKTHROUGH_SEEN_KEY } from "@/components/AppWalkthrough";
import { OverlayBackdrop, OverlayBackButton } from "@/components/OverlayChrome";
import { playCoachPreview, stopAllTts } from "@/components/coachVoicePlayback";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { sessionFromPlanDay } from "@/lib/activeWorkout";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona, EquipmentOption } from "@/lib/userProfile";
import { ADAPTIVE_MODE_LABELS, ADAPTIVE_MODES } from "@/lib/adaptive";
import { COACH_PERSONA_LABELS, EQUIPMENT_LABELS } from "@/lib/userProfile";
import { MatchedPlanPreviewCard } from "@/components/onboarding/MatchedPlanPreviewCard";
import {
  ONBOARDING_GREETING_SAMPLES,
  ONBOARDING_LANGUAGE_OPTIONS,
  ONBOARDING_PRIMARY_FOCUS,
  ONBOARDING_SESSION_MINUTES,
  ONBOARDING_STARTING_POINT,
  ONBOARDING_WEEKLY_DAYS,
  SKIP_ONBOARDING_DRAFT,
  type OnboardingDraft,
  type OnboardingPrimaryFocus,
  type OnboardingSessionMinutes,
  type OnboardingStartingPoint,
  type OnboardingWeeklyDays,
  dayOnePlanForDraft,
  onboardingMatchedSummary,
  profilePayloadFromOnboardingDraft,
  showBarWithoutEquipmentNote,
} from "@/lib/onboardingFlow";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";

const TOTAL_PROGRESS_STEPS = 5;

const PRIMARY_FOCUS_LABELS: Record<OnboardingPrimaryFocus, string> = {
  first_pullup: "Get my first pull-up",
  pushup_strength: "Build push-up strength",
  daily_consistency: "Stay consistent every day",
  form_safety: "Fix my form & avoid injury",
  skills_unlock: "Unlock skills (handstand, L-sit)",
  muscle_up: "First muscle-up",
};

const STARTING_LABELS: Record<OnboardingStartingPoint, string> = {
  new_to_training: "New to training",
  pushups_5_15: "Can do 5–15 push-ups",
  pushups_15_plus: "15+ push-ups and some pull-ups",
  trains_skills: "I train skills already",
};

const VIBE_OPTIONS: { id: CoachPersona; label: string }[] = [
  { id: "encouraging", label: "Supportive" },
  { id: "drill_sergeant", label: "Strict" },
  { id: "gym_bro", label: "Hype" },
];

function markWalkthroughSeen(): void {
  try {
    window.localStorage.setItem(WALKTHROUGH_SEEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

type StepId = "welcome" | "goal" | "starting" | "equipment" | "language" | "payoff";

const STEP_ORDER: StepId[] = ["welcome", "goal", "starting", "equipment", "language", "payoff"];

function progressStepIndex(step: StepId): number {
  const idx = STEP_ORDER.indexOf(step);
  if (idx <= 0) return 0;
  return idx;
}

export function OnboardingFlow({
  open,
  onClose,
  onComplete,
  onStartDayOne,
  initialPrimaryFocus,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: (state: AthleteSnapshot) => void;
  onStartDayOne: (session: ReturnType<typeof sessionFromPlanDay>) => void;
  initialPrimaryFocus?: OnboardingPrimaryFocus | null;
}) {
  const [step, setStep] = useState<StepId>("welcome");
  const [draft, setDraft] = useState<OnboardingDraft>(SKIP_ONBOARDING_DRAFT);
  const [payoffPhase, setPayoffPhase] = useState<"building" | "ready">("building");
  const [saving, setSaving] = useState(false);
  const [hearLoading, setHearLoading] = useState<LanguageCode | null>(null);
  const [hearPlaying, setHearPlaying] = useState<LanguageCode | null>(null);

  const progressStep = progressStepIndex(step);
  const showProgress = step !== "welcome";

  const dayOne = useMemo(() => dayOnePlanForDraft(draft), [draft]);

  const goBack = useCallback(() => {
    const idx = STEP_ORDER.indexOf(step);
    if (idx > 0) setStep(STEP_ORDER[idx - 1]!);
  }, [step]);

  const dismiss = useCallback(() => {
    onClose();
  }, [onClose]);

  useOverlayBackNav(open && step !== "welcome", goBack, "onboarding-flow");

  useEffect(() => {
    if (!open) {
      setStep("welcome");
      setDraft(SKIP_ONBOARDING_DRAFT);
      setPayoffPhase("building");
      return;
    }
    if (initialPrimaryFocus) {
      setDraft((current) => ({ ...current, primaryFocus: initialPrimaryFocus }));
      setStep("goal");
    } else {
      setStep("welcome");
      setDraft(SKIP_ONBOARDING_DRAFT);
    }
    setPayoffPhase("building");
  }, [open, initialPrimaryFocus]);

  useEffect(() => {
    if (step !== "payoff") return;
    setPayoffPhase("building");
    const timer = window.setTimeout(() => setPayoffPhase("ready"), 1000);
    return () => window.clearTimeout(timer);
  }, [step]);

  useEffect(() => {
    stopAllTts();
    setHearPlaying(null);
    setHearLoading(null);
  }, [step]);

  useEffect(() => () => stopAllTts(), []);

  async function persistProfile(
    nextDraft: OnboardingDraft,
    onboardingCompleted: boolean,
  ): Promise<AthleteSnapshot | null> {
    setSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profilePayloadFromOnboardingDraft(nextDraft, onboardingCompleted)),
      });
      if (!response.ok) return null;
      const data = (await response.json()) as { state: AthleteSnapshot };
      markWalkthroughSeen();
      onComplete(data.state);
      return data.state;
    } finally {
      setSaving(false);
    }
  }

  async function finishSkip() {
    await persistProfile(SKIP_ONBOARDING_DRAFT, true);
    dismiss();
  }

  async function finishGoHome() {
    await persistProfile(draft, true);
    dismiss();
  }

  async function finishStartDayOne() {
    const state = await persistProfile(draft, true);
    if (!state) return;
    const language = draft.language;
    onStartDayOne(sessionFromPlanDay(dayOne, language));
    dismiss();
  }

  async function hearCoach(code: LanguageCode) {
    if (hearPlaying === code) {
      stopAllTts();
      setHearPlaying(null);
      setHearLoading(null);
      return;
    }
    stopAllTts();
    setHearLoading(code);
    setHearPlaying(null);
    try {
      const sample = ONBOARDING_GREETING_SAMPLES[code];
      setHearPlaying(code);
      setHearLoading(null);
      await playCoachPreview(sample, code);
    } finally {
      setHearLoading(null);
      setHearPlaying(null);
    }
  }

  if (!open) return null;

  function CardButton({
    selected,
    onClick,
    children,
  }: {
    selected?: boolean;
    onClick: () => void;
    children: ReactNode;
  }) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`flex min-h-[56px] w-full items-center rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
          selected
            ? "border-[#ea580c]/50 bg-[#ea580c]/15 text-[#fdba74]"
            : "border-white/[0.08] bg-[#111110]/80 text-[#f5f4f0]"
        }`}
      >
        {children}
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-[75] flex flex-col bg-[#111110]">
      <OverlayBackdrop onClose={dismiss} label="Close onboarding" />
      <div className="relative flex min-h-0 flex-1 flex-col">
        <header className="shrink-0 border-b border-white/[0.08] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between gap-2">
            {step !== "welcome" ? (
              <OverlayBackButton onClose={goBack} label="Back" />
            ) : (
              <span className="w-10" />
            )}
            {step !== "welcome" && step !== "payoff" ? (
              <button
                type="button"
                onClick={() => void finishSkip()}
                disabled={saving}
                className="min-h-[44px] rounded-full px-3 text-sm font-semibold text-[#9b9993]"
              >
                Skip
              </button>
            ) : (
              <span className="w-10" />
            )}
          </div>
          {showProgress ? (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-[#9b9993]">
                <span>Your plan</span>
                <span>
                  {progressStep}/{TOTAL_PROGRESS_STEPS}
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-xl bg-[#ea580c] transition-[width] duration-300"
                  style={{ width: `${(progressStep / TOTAL_PROGRESS_STEPS) * 100}%` }}
                />
              </div>
            </div>
          ) : null}
        </header>

        <div
          className={`min-h-0 flex-1 px-4 py-4 ${
            step === "language"
              ? "flex flex-col overflow-hidden pb-0"
              : "overflow-y-auto overscroll-contain pb-[calc(1rem+env(safe-area-inset-bottom))]"
          }`}
        >
          {step === "welcome" ? (
            <div className="mx-auto flex max-w-md flex-col justify-center py-8">
              <h1 className="font-[family-name:var(--font-bebas)] text-4xl leading-tight text-[#f5f4f0]">
                Your calisthenics coach, in your language.
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#9b9993]">
                Answer 4 quick questions and get a Day 1 workout built for you · about 45 seconds.
              </p>
              <button
                type="button"
                onClick={() => setStep("goal")}
                className="rq-btn-primary mt-8 min-h-[56px] w-full rounded-2xl text-base font-bold"
              >
                Start
              </button>
              <button
                type="button"
                onClick={() => void finishSkip()}
                className="mt-3 min-h-[48px] text-sm font-semibold text-[#9b9993]"
              >
                Skip, just explore
              </button>
            </div>
          ) : null}

          {step === "goal" ? (
            <MotionStep title="What do you want most right now?">
              <div className="space-y-2">
                {ONBOARDING_PRIMARY_FOCUS.map((focus) => (
                  <CardButton
                    key={focus}
                    selected={draft.primaryFocus === focus}
                    onClick={() => {
                      setDraft((d) => ({ ...d, primaryFocus: focus }));
                      setStep("starting");
                    }}
                  >
                    {PRIMARY_FOCUS_LABELS[focus]}
                  </CardButton>
                ))}
              </div>
            </MotionStep>
          ) : null}

          {step === "starting" ? (
            <MotionStep title="Where are you starting from?">
              <p className="mb-4 text-sm text-[#9b9993]">No judgment — pick what feels true today.</p>
              <div className="space-y-2">
                {ONBOARDING_STARTING_POINT.map((point) => (
                  <CardButton
                    key={point}
                    selected={draft.startingPoint === point}
                    onClick={() => {
                      setDraft((d) => ({ ...d, startingPoint: point }));
                      setStep("equipment");
                    }}
                  >
                    {STARTING_LABELS[point]}
                  </CardButton>
                ))}
              </div>
            </MotionStep>
          ) : null}

          {step === "equipment" ? (
            <MotionStep title="Equipment & schedule">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
                Equipment
              </p>
              <div className="mb-4 space-y-2">
                {(["none", "pullup_bar", "full_park"] as EquipmentOption[]).map((equipment) => (
                  <CardButton
                    key={equipment}
                    selected={draft.equipment === equipment}
                    onClick={() => setDraft((d) => ({ ...d, equipment }))}
                  >
                    {EQUIPMENT_LABELS[equipment]}
                  </CardButton>
                ))}
              </div>
              {showBarWithoutEquipmentNote(draft.primaryFocus, draft.equipment) ? (
                <p className="mb-4 rounded-xl border border-[#ea580c]/25 bg-[#ea580c]/10 px-3 py-2 text-xs text-[#fdba74]">
                  We&apos;ll start with rows and floor progressions until you have a bar.
                </p>
              ) : null}
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
                Days / week
              </p>
              <div className="mb-4 flex flex-wrap gap-2">
                {ONBOARDING_WEEKLY_DAYS.map((days) => (
                  <Chip
                    key={days}
                    selected={draft.weeklyDays === days}
                    onClick={() => setDraft((d) => ({ ...d, weeklyDays: days as OnboardingWeeklyDays }))}
                    label={days === 5 ? "5+" : String(days)}
                  />
                ))}
              </div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
                Any accessibility or joint needs?
              </p>
              <div className="mb-4 flex flex-wrap gap-2">
                {ADAPTIVE_MODES.map((mode) => (
                  <Chip
                    key={mode}
                    selected={draft.adaptiveMode === mode}
                    onClick={() => setDraft((d) => ({ ...d, adaptiveMode: mode }))}
                    label={ADAPTIVE_MODE_LABELS[mode]}
                  />
                ))}
              </div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
                Height and weight (optional)
              </p>
              <p className="mb-2 text-xs text-[#9b9993]">
                Used to grade leverage skills. Leave blank for 170 cm and 70 kg.
              </p>
              <div className="mb-4 grid grid-cols-2 gap-2">
                <label className="text-xs text-[#9b9993]">
                  Height (cm)
                  <input
                    type="number"
                    inputMode="numeric"
                    min={120}
                    max={220}
                    value={draft.heightCm ?? ""}
                    onChange={(event) =>
                      setDraft((d) => ({
                        ...d,
                        heightCm: event.target.value ? Number(event.target.value) : null,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#191918] px-3 text-sm text-[#f5f4f0]"
                  />
                </label>
                <label className="text-xs text-[#9b9993]">
                  Weight (kg)
                  <input
                    type="number"
                    inputMode="decimal"
                    min={35}
                    max={180}
                    value={draft.weightKg ?? ""}
                    onChange={(event) =>
                      setDraft((d) => ({
                        ...d,
                        weightKg: event.target.value ? Number(event.target.value) : null,
                      }))
                    }
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#191918] px-3 text-sm text-[#f5f4f0]"
                  />
                </label>
              </div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
                Session length
              </p>
              <div className="mb-6 flex flex-wrap gap-2">
                {ONBOARDING_SESSION_MINUTES.map((minutes) => (
                  <Chip
                    key={minutes}
                    selected={draft.sessionMinutes === minutes}
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        sessionMinutes: minutes as OnboardingSessionMinutes,
                      }))
                    }
                    label={`${minutes} min`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setStep("language")}
                className="rq-btn-primary min-h-[56px] w-full rounded-2xl font-bold"
              >
                Continue
              </button>
            </MotionStep>
          ) : null}

          {step === "language" ? (
            <div className="mx-auto flex min-h-0 max-w-md flex-1 flex-col">
              <h2 className="shrink-0 text-2xl font-bold text-[#f5f4f0]">Coach language & vibe</h2>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-4">
                <div className="grid grid-cols-2 gap-2">
                  {ONBOARDING_LANGUAGE_OPTIONS.map((option) => (
                    <div
                      key={option.code}
                      className={`rounded-xl border px-2.5 py-2 ${
                        draft.language === option.code
                          ? "border-[#ea580c]/50 bg-[#ea580c]/10"
                          : "border-white/[0.08] bg-[#111110]/80"
                      }`}
                    >
                      <button
                        type="button"
                        className="flex min-h-[40px] w-full items-center text-left"
                        onClick={() => setDraft((d) => ({ ...d, language: option.code }))}
                      >
                        <span className="font-indic-script line-clamp-2 text-sm font-semibold leading-snug text-[#f5f4f0]">
                          {option.scriptLabel}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void hearCoach(option.code)}
                        className={`mt-1.5 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border px-2 text-[10px] font-semibold ${
                          hearPlaying === option.code
                            ? "border-[#ea580c] bg-[#ea580c]/20 text-[#fdba74]"
                            : "border-white/15 text-[#ea580c]"
                        }`}
                      >
                        {hearLoading === option.code
                          ? "Loading…"
                          : hearPlaying === option.code
                            ? "■ Playing"
                            : "▶ Hear coach"}
                      </button>
                    </div>
                  ))}
                </div>
                <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wider text-[#9b9993]">
                  Vibe
                </p>
                <div className="flex flex-wrap gap-2">
                  {VIBE_OPTIONS.map((vibe) => (
                    <Chip
                      key={vibe.id}
                      selected={draft.coachPersona === vibe.id}
                      onClick={() => setDraft((d) => ({ ...d, coachPersona: vibe.id }))}
                      label={vibe.label}
                    />
                  ))}
                </div>
              </div>
              <div className="shrink-0 border-t border-white/[0.08] bg-[#111110] px-0 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                <button
                  type="button"
                  onClick={() => setStep("payoff")}
                  className="rq-btn-primary min-h-[56px] w-full rounded-2xl font-bold"
                >
                  Build my Week 1
                </button>
              </div>
            </div>
          ) : null}

          {step === "payoff" ? (
            <div className="mx-auto max-w-md py-4">
              {payoffPhase === "building" ? (
                <p className="text-center text-lg font-semibold text-[#f5f4f0]">
                  Building your Week 1 plan…
                </p>
              ) : (
                <>
                  <h2 className="text-center text-2xl font-bold text-[#f5f4f0]">
                    Your Week 1 plan is ready
                  </h2>
                  <p className="mt-2 text-center text-sm text-[#9b9993]">
                    {onboardingMatchedSummary(draft)}
                  </p>
                  <MatchedPlanPreviewCard draft={draft} />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void finishStartDayOne()}
                    className="rq-btn-primary mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold disabled:opacity-70"
                  >
                    {saving ? (
                      <>
                        <span
                          className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white"
                          aria-hidden
                        />
                        Building your plan…
                      </>
                    ) : (
                      "Start Day 1"
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void finishGoHome()}
                    className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 text-sm font-semibold text-[#9b9993] underline-offset-4 hover:text-[#f5f4f0] hover:underline disabled:opacity-70"
                  >
                    {saving ? (
                      <>
                        <span
                          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#9b9993]/40 border-t-[#9b9993]"
                          aria-hidden
                        />
                        Building your plan…
                      </>
                    ) : (
                      "Go to Home"
                    )}
                  </button>
                </>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MotionStep({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md">
      <h2 className="text-2xl font-bold text-[#f5f4f0]">{title}</h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Chip({
  selected,
  onClick,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-4 text-sm font-semibold ${
        selected
          ? "border-[#ea580c]/50 bg-[#ea580c]/15 text-[#fdba74]"
          : "border-white/[0.08] text-[#f5f4f0]"
      }`}
    >
      {label}
    </button>
  );
}
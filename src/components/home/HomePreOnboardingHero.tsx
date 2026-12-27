"use client";

import { HOME_QUICK_START_GOALS } from "@/lib/homePreOnboarding";
import type { OnboardingPrimaryFocus } from "@/lib/onboardingFlow";

export function HomePreOnboardingHero({
  onOpenPlanBuilder,
  onTrySampleWorkout,
}: {
  onOpenPlanBuilder: (primaryFocus?: OnboardingPrimaryFocus) => void;
  onTrySampleWorkout: () => void;
}) {
  return (
    <section className="rq-card rounded-2xl border border-white/[0.08] bg-[#191918] p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
        Build your plan (30s)
      </p>
      <h2 className="mt-2 font-[family-name:var(--font-bebas)] text-3xl leading-tight text-[#f5f4f0]">
        Build your calisthenics plan
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-[#9b9993]">
        Pick your goal, equipment, and daily time — takes 30 seconds.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {HOME_QUICK_START_GOALS.map((entry) => (
          <button
            key={`${entry.resolutionGoal}-${entry.primaryFocus}`}
            type="button"
            onClick={() => onOpenPlanBuilder(entry.primaryFocus)}
            className="min-h-[44px] rounded-lg border border-white/[0.08] bg-[#232321] px-3 text-xs font-semibold text-[#f5f4f0] transition hover:border-[#ea580c]/40 hover:bg-[#ea580c]/10"
          >
            {entry.pillLabel}
          </button>
        ))}
      </div>

      <button
        type="button"
        onClick={() => onOpenPlanBuilder()}
        className="rq-btn-primary mt-4 min-h-[52px] w-full rounded-xl text-base font-bold"
      >
        Build my plan (30s)
      </button>

      <button
        type="button"
        onClick={onTrySampleWorkout}
        className="mt-3 min-h-[44px] w-full text-sm font-semibold text-[#9b9993] underline-offset-4 hover:text-[#f5f4f0] hover:underline"
      >
        Try sample workout instead →
      </button>
    </section>
  );
}
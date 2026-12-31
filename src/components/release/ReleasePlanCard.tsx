"use client";

import { useEffect, useState } from "react";
import type { GeneratedPlan } from "@/lib/planGeneration";

function releaseModeOn(): boolean {
  const value = process.env.NEXT_PUBLIC_REPQUEST_RELEASE_MODE?.trim().toLowerCase();
  return value === "1" || value === "true" || value === "yes";
}

/** Shows the plan built during the release quiz once the athlete has paid. Renders nothing otherwise. */
export function ReleasePlanCard() {
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);

  useEffect(() => {
    if (!releaseModeOn()) return;
    let cancelled = false;
    void fetch("/api/release/plan")
      .then(async (response) => (response.ok ? ((await response.json()) as { premium?: boolean; plan?: GeneratedPlan }) : null))
      .then((data) => {
        if (!cancelled && data?.premium && data.plan) setPlan(data.plan);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!plan) return null;

  return (
    <section className="mx-auto mb-4 max-w-7xl px-4 pt-4" data-release-plan>
      <div className="rounded-2xl border border-white/[0.08] bg-[#191918] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">Your plan</p>
        <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-tight text-[#f5f4f0]">{plan.title}</h2>
        <p className="mt-1 text-sm text-[#9b9993]">
          {plan.summary} {plan.weeks} weeks.
        </p>
        <ol className="mt-3 space-y-2">
          {plan.days.map((day) => (
            <li key={day.day} className="rounded-xl border border-white/[0.06] bg-[#111110] px-3 py-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold text-[#f5f4f0]">
                  {day.day} · {day.title}
                </span>
                <span className="shrink-0 text-xs text-[#9b9993]">{day.minutes} min</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#9b9993]">{day.blocks.join(" · ")}</p>
            </li>
          ))}
        </ol>
        {plan.firstSession.length ? (
          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">First session</p>
            <p className="mt-1 text-sm text-[#f5f4f0]">{plan.firstSession.join(" · ")}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

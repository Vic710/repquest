"use client";

import type { GeneratedPlanDay } from "@/lib/planGeneration";

import { useEffect, useState } from "react";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { LanguageCode } from "@/lib/types";
import {
  WEEKDAYS,
  currentWeekday,
  plainText,
  prescriptionLabel,
  releaseSessionCompleted,
  releaseWorkout,
  selectReleaseSession,
  weekdayIndex,
} from "@/lib/releasePlanSession";
import { ReleasePlanStatus, useReleasePlan } from "@/components/release/ReleasePlanProvider";

function useCurrentDate(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const update = () => setNow(new Date());
    const timer = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return now;
}

export function ReleaseTodayCard({
  languageCode,
  onStartWorkout,
  onOpenPlan,
  todayLogs = [],
}: {
  languageCode: LanguageCode;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
  onOpenPlan?: () => void;
  todayLogs?: { exerciseName: string; sets: number }[];
}) {
  const { plan, status } = useReleasePlan();
  const now = useCurrentDate();
  if (!plan) return status === "off" ? null : <ReleasePlanStatus />;
  const selected = selectReleaseSession(plan, now);
  if (!selected) return null;
  const session = releaseWorkout(plan, selected.day, languageCode);
  const completed = releaseSessionCompleted(session, todayLogs);

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#191918] p-5" data-release-today>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
          {selected.isToday ? "Today's session" : "Rest day · Next session"}
        </p>
        <p className="shrink-0 text-xs text-[#9b9993]">
          {plainText(selected.day.day)} · {selected.day.minutes} min
        </p>
      </div>
      <h1 className="mt-2 font-[family-name:var(--font-bebas)] text-4xl leading-tight text-[#f5f4f0]">
        {plainText(selected.day.title)}
      </h1>
      <p className="text-sm text-[#9b9993]">
        {selected.isToday
          ? plainText(plan.title)
          : "Today is for recovery. You can also start your next session now."}
      </p>
      <ol className="mt-4 divide-y divide-white/[0.06] border-y border-white/[0.06]">
        {session.exercises.map((exercise) => (
          <li key={exercise.id} className="flex items-baseline justify-between gap-3 py-2.5">
            <span className="min-w-0 text-sm text-[#f5f4f0]">{exercise.name}</span>
            <span className="shrink-0 text-xs tabular-nums text-[#9b9993]">{prescriptionLabel(exercise)}</span>
          </li>
        ))}
      </ol>
      {completed ? <p className="mt-4 text-sm font-medium text-[#f5f4f0]">Session completed today.</p> : null}
      <button
        type="button"
        onClick={() => onStartWorkout?.(session)}
        className={
          completed
            ? "mt-3 min-h-[48px] w-full rounded-xl border border-white/15 text-sm font-semibold text-[#f5f4f0]"
            : "rq-btn-primary mt-4 min-h-[52px] w-full rounded-xl text-base font-bold"
        }
      >
        {completed ? "Repeat session" : selected.isToday ? "Start today's session" : "Start next session"}
      </button>
      {onOpenPlan ? (
        <button
          type="button"
          onClick={onOpenPlan}
          className="mt-2 min-h-[44px] w-full text-sm font-medium text-[#9b9993] hover:text-[#f5f4f0]"
        >
          View weekly plan
        </button>
      ) : null}
    </section>
  );
}

export function ReleasePlanCard({
  languageCode = "en-IN",
  onStartWorkout,
}: {
  languageCode?: LanguageCode;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
}) {
  const { plan, status } = useReleasePlan();
  const now = useCurrentDate();
  if (!plan) {
    return status === "off" ? null : (
      <div className="mx-auto max-w-7xl px-4 pt-4">
        <ReleasePlanStatus />
      </div>
    );
  }
  const selected = selectReleaseSession(plan, now);
  const today = currentWeekday(now);
  const recognized = plan.days.every((day) => weekdayIndex(day.day) >= 0);
  type Row = { label: string; weekdayNumber: number; day: GeneratedPlanDay | null; index: number };
  const rows: Row[] = [];
  if (recognized) {
    WEEKDAYS.forEach((weekday, weekdayNumber) => {
      let found = false;
      plan.days.forEach((day, index) => {
        if (weekdayIndex(day.day) === weekdayNumber) {
          found = true;
          rows.push({ label: weekday, weekdayNumber, day, index });
        }
      });
      if (!found) rows.push({ label: weekday, weekdayNumber, day: null, index: -1 });
    });
  } else {
    plan.days.forEach((day, index) => {
      rows.push({ label: plainText(day.day), weekdayNumber: -1, day, index });
    });
  }
  const selectedSession = selected ? releaseWorkout(plan, selected.day, languageCode) : null;

  return (
    <section className="mx-auto mb-4 max-w-7xl px-4 pt-4" data-release-plan>
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">Your plan</p>
      <h1 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-tight text-[#f5f4f0]">
        {plainText(plan.title)}
      </h1>
      <p className="mt-1 text-sm text-[#9b9993]">{plainText(plan.summary)}</p>

      {selected && selectedSession ? (
        <div className="mt-4 rounded-2xl border border-[#ea580c]/50 bg-[#191918] p-4">
          <p className="text-xs font-medium text-[#ea580c]">
            {selected.isToday ? "Today" : "Rest day · Next session"} · {plainText(selected.day.day)}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#f5f4f0]">{plainText(selected.day.title)}</h2>
          <ul className="mt-2 space-y-1.5">
            {selectedSession.exercises.map((exercise) => (
              <li key={exercise.id} className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 text-[#f5f4f0]">{exercise.name}</span>
                <span className="shrink-0 text-xs tabular-nums text-[#9b9993]">{prescriptionLabel(exercise)}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onStartWorkout?.(selectedSession)}
            className="rq-btn-primary mt-4 min-h-[48px] w-full rounded-xl text-sm font-bold"
          >
            {selected.isToday ? "Start today's session" : "Start next session"}
          </button>
        </div>
      ) : null}

      <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#191918] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-semibold text-[#f5f4f0]">Weekly schedule</h2>
          <span className="text-xs text-[#9b9993]">{plan.weeks}-week plan</span>
        </div>
        <ol className="mt-2 divide-y divide-white/[0.06]">
          {rows.map((row) => {
            const isCurrent = selected?.index === row.index;
            return (
              <li key={row.label + "-" + row.index} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#9b9993]">
                    {row.label}
                    {row.weekdayNumber === today ? <span className="ml-2 text-[#ea580c]">Today</span> : null}
                  </p>
                  {row.day ? (
                    <>
                      <p className="mt-0.5 text-sm font-medium text-[#f5f4f0]">{plainText(row.day.title)}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-[#9b9993]">
                        {row.day.blocks.map(plainText).join(" · ")}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 text-sm text-[#9b9993]">Rest</p>
                  )}
                </div>
                {row.day ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-xs text-[#9b9993]">{row.day.minutes} min</span>
                    {!isCurrent ? (
                      <button
                        type="button"
                        aria-label={"Start " + row.label + " session"}
                        onClick={() => {
                          if (row.day) onStartWorkout?.(releaseWorkout(plan, row.day, languageCode));
                        }}
                        className="min-h-[40px] rounded-lg border border-white/10 px-3 text-xs font-medium text-[#f5f4f0]"
                      >
                        Start
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-[#9b9993]">
        Repeat this weekly schedule for {plan.weeks} weeks. Add reps or a few seconds to each hold when every set feels controlled.
      </p>
    </section>
  );
}

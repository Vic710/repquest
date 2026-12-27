"use client";

import { useEffect, useMemo, useState } from "react";
import { SlidersIcon } from "@/components/Icons";
import {
  ADAPTIVE_MODE_LABELS,
  ADAPTIVE_MODE_SHORT,
  ADAPTIVE_MODES,
  type AdaptiveMode,
} from "@/lib/adaptive";
import { buildRecoverySession } from "@/lib/recovery";
import type { LanguageCode } from "@/lib/types";
import { displayStreak } from "@/lib/displayStreak";
import {
  GOAL_LABELS,
  LEVEL_LABELS,
  type AthleteLevel,
  isRecoveryDay,
  type PlanDay,
  type PrescribedExercise,
  type ResolutionGoal,
  type PlanCompletionStats,
} from "@/lib/workoutPlans";

const LANGUAGE_OPTIONS = [
  { code: "en-IN", label: "EN" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "mr-IN", label: "मराठी" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "te-IN", label: "తెలుగు" },
  { code: "bn-IN", label: "বাংলা" },
] as const;

const WEEK_BLOCKS = [
  { label: "Week 1", days: [1, 2, 3, 4, 5, 6, 7] },
  { label: "Week 2", days: [8, 9, 10, 11, 12, 13, 14] },
  { label: "Week 3", days: [15, 16, 17, 18, 19, 20, 21] },
  { label: "Week 4", days: [22, 23, 24, 25, 26, 27, 28] },
  { label: "Week 5", days: [29, 30] },
] as const;

function exerciseTargetLabel(exercise: PrescribedExercise): string {
  const target = exercise.targetHoldSeconds
    ? `${exercise.targetHoldSeconds}s hold`
    : `${exercise.targetReps ?? 0} reps`;
  return `${exercise.sets} × ${target} · ${exercise.restSeconds}s rest`;
}

export interface PlanViewProps {
  selectedGoal: ResolutionGoal;
  selectedLevel: AthleteLevel;
  selectedLanguage: string;
  adaptiveMode: AdaptiveMode;
  day: PlanDay;
  stats: PlanCompletionStats;
  /** Workout streak from profile (same source as Home). */
  athleteStreak?: number;
  completedDays: number[];
  selectedDay: number;
  customizeOpen: boolean;
  loggedSets: Set<string>;
  dayLocked: boolean;
  busySet: string | null;
  resolutionGoals: readonly ResolutionGoal[];
  athleteLevels: readonly AthleteLevel[];
  onPickDay: (day: number) => void;
  onToggleCustomize: (open: boolean) => void;
  onGoalChange: (goal: ResolutionGoal) => void;
  onLevelChange: (level: AthleteLevel) => void;
  onLanguageChange: (code: string) => void;
  onAdaptiveModeChange: (mode: AdaptiveMode) => void;
  onStartWorkout?: (day: PlanDay) => void;
  onLogSet: (exercise: PrescribedExercise, setNumber: number) => void;
  onRepeatDay?: () => void;
  onStartRecovery?: (session: ReturnType<typeof buildRecoverySession>) => void;
  setKey: (exerciseId: string, setNumber: number) => string;
}

export function PlanView({
  selectedGoal,
  selectedLevel,
  selectedLanguage,
  adaptiveMode,
  day,
  stats,
  athleteStreak = 0,
  completedDays,
  selectedDay,
  customizeOpen,
  loggedSets,
  dayLocked,
  busySet,
  resolutionGoals,
  athleteLevels,
  onPickDay,
  onToggleCustomize,
  onGoalChange,
  onLevelChange,
  onLanguageChange,
  onAdaptiveModeChange,
  onStartWorkout,
  onLogSet,
  onRepeatDay,
  onStartRecovery,
  setKey,
}: PlanViewProps) {
  const [weekIndex, setWeekIndex] = useState(0);
  useEffect(() => {
    const idx = WEEK_BLOCKS.findIndex((block) =>
      (block.days as readonly number[]).includes(selectedDay),
    );
    if (idx >= 0) setWeekIndex(idx);
  }, [selectedDay]);
  const week = WEEK_BLOCKS[weekIndex] ?? WEEK_BLOCKS[0];
  const weekCells = useMemo(() => {
    const slots: (number | null)[] = [...week.days];
    while (slots.length < 7) slots.push(null);
    return slots.slice(0, 7);
  }, [week.days]);

  const subtitle = `${GOAL_LABELS[selectedGoal]} · ${LEVEL_LABELS[selectedLevel]}`;
  const exerciseCount = day.exercises.length;
  const progressPct = stats.completionPercent;
  const streakDays = displayStreak(athleteStreak, stats.currentStreak);
  const adaptiveActive = adaptiveMode !== "none";

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 text-[#f5f4f0]">
      <header className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-[family-name:var(--font-bebas)] text-3xl tracking-wide text-[#f5f4f0] md:text-4xl">
              30-Day Plan
            </h2>
            <p className="mt-1 text-sm text-[#9b9993]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => onToggleCustomize(!customizeOpen)}
            className="flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border border-white/15 bg-[#191918] px-3 text-xs font-semibold text-[#e2e8f0]"
            aria-expanded={customizeOpen}
          >
            <SlidersIcon size={16} className="text-[#9b9993]" />
            Customize
          </button>
        </div>
        <div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#2e9e5b] transition-[width] duration-300"
              style={{ width: `${Math.min(100, progressPct)}%` }}
            />
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#9b9993]">
              {stats.completedCount}/30 days · {progressPct}%
            </span>
            <span className="font-semibold text-[#ea580c]">{streakDays}d streak</span>
          </div>
        </div>
      </header>

      <section>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">{week.label}</p>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={weekIndex <= 0}
              onClick={() => setWeekIndex((i) => Math.max(0, i - 1))}
              className="min-h-[36px] min-w-[36px] rounded-full border border-white/10 bg-[#191918] text-sm disabled:opacity-30"
              aria-label="Previous week"
            >
              ‹
            </button>
            <button
              type="button"
              disabled={weekIndex >= WEEK_BLOCKS.length - 1}
              onClick={() => setWeekIndex((i) => Math.min(WEEK_BLOCKS.length - 1, i + 1))}
              className="min-h-[36px] min-w-[36px] rounded-full border border-white/10 bg-[#191918] text-sm disabled:opacity-30"
              aria-label="Next week"
            >
              ›
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {weekCells.map((dayNum, index) => {
            if (dayNum == null) {
              return <div key={`pad-${index}`} className="min-h-[56px]" aria-hidden />;
            }
            const done = completedDays.includes(dayNum);
            const active = dayNum === selectedDay;
            const planDayRest = isRecoveryDay(dayNum);
            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => onPickDay(dayNum)}
                className={`flex min-h-[56px] flex-col items-center justify-center rounded-xl border px-1 py-2 text-center transition-colors ${
                  active
                    ? "border-[#ea580c] bg-[#ea580c] text-white"
                    : done
                      ? "border-[#2e9e5b]/40 bg-[#2e9e5b]/15 text-[#86efac]"
                      : planDayRest
                        ? "border-transparent bg-[#232321] text-[#9b9993]"
                        : "border-white/10 bg-[#191918] text-[#c5d0e0]"
                }`}
                aria-label={`Day ${dayNum}${done ? ", completed" : ""}${planDayRest ? ", rest" : ""}`}
              >
                <span className="text-sm font-bold">{dayNum}</span>
                {active ? (
                  <span className="mt-0.5 text-[9px] font-semibold uppercase">Today</span>
                ) : done ? (
                  <span className="mt-0.5 text-[10px]" aria-hidden>
                    ✓
                  </span>
                ) : planDayRest ? (
                  <span className="mt-0.5 text-[8px] font-medium uppercase tracking-wide">Rest</span>
                ) : (
                  <span className="mt-1 h-1 w-1 rounded-full bg-white/25" aria-hidden />
                )}
              </button>
            );
          })}
        </div>
      </section>

      <article className="rq-glow-hero rounded-2xl border border-white/10 bg-[#191918] p-5">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9b9993]">
          <span>
            Day {day.dayNumber} · {day.estimatedMinutes} min · {exerciseCount} exercises
          </span>
          {adaptiveActive ? (
            <span className="rounded-full border border-white/15 bg-[#232321] px-2 py-0.5 text-[#f5f4f0]">
              Adaptive: {ADAPTIVE_MODE_SHORT[adaptiveMode]}
            </span>
          ) : null}
        </div>
        <h3 className="mt-2 text-xl font-semibold text-[#f5f4f0]">{day.focusTitle}</h3>
        <p className="mt-1 text-sm leading-snug text-[#9b9993]">{day.warmupCue}</p>
        {onStartWorkout ? (
          <button
            type="button"
            onClick={() => onStartWorkout(day)}
            className="mt-4 min-h-[52px] w-full rounded-xl bg-[#ea580c] px-4 text-base font-bold text-white"
          >
            Start Guided Session
          </button>
        ) : null}
        {onStartRecovery ? (
          <button
            type="button"
            onClick={() =>
              onStartRecovery(
                buildRecoverySession("upper_back", selectedLanguage as LanguageCode),
              )
            }
            className="mt-3 w-full text-center text-sm font-semibold text-[#9b9993] underline decoration-white/20 underline-offset-4 hover:text-[#e2e8f0]"
          >
            Feeling sore? Switch to 5-min recovery
          </button>
        ) : null}
      </article>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
            Today&apos;s exercises
          </p>
          <p className="text-[10px] text-[#64748b]">Tap a set to log</p>
        </div>
        {day.exercises.map((exercise) => (
          <article
            key={exercise.exerciseId}
            className="rounded-2xl border border-white/[0.06] bg-[#191918] p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h4 className="font-semibold text-[#f5f4f0]">
                {exercise.name}
                {exercise.adapted ? (
                  <span className="ml-2 rounded-lg bg-[#ea580c]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#fb923c] border border-[#ea580c]/30">
                    Adapted
                  </span>
                ) : null}
              </h4>
              <p className="text-xs text-[#9b9993]">{exerciseTargetLabel(exercise)}</p>
            </div>
            <p className="mt-1 text-sm text-[#9b9993]">{exercise.formCue}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {Array.from({ length: exercise.sets }, (_, index) => {
                const setNumber = index + 1;
                const key = setKey(exercise.exerciseId, setNumber);
                const done = dayLocked || loggedSets.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={done || busySet !== null}
                    onClick={() => onLogSet(exercise, setNumber)}
                    className={`min-h-[40px] rounded-full px-4 text-xs font-semibold ${
                      done
                        ? "border border-emerald-500/35 bg-emerald-500/15 text-emerald-300"
                        : "border border-white/15 bg-white/[0.03] text-[#9b9993] hover:border-white/25"
                    }`}
                  >
                    {done ? `Set ${setNumber} ✓` : `Set ${setNumber}`}
                  </button>
                );
              })}
            </div>
          </article>
        ))}
      </section>

      {completedDays.includes(day.dayNumber) && dayLocked && onRepeatDay ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#2e9e5b]/30 bg-[#2e9e5b]/10 px-4 py-3 text-sm">
          <p className="text-[#e2e8f0]">Day {day.dayNumber} complete — great work.</p>
          <button
            type="button"
            onClick={onRepeatDay}
            className="rounded-full border border-[#2e9e5b]/40 px-3 py-1 text-xs font-semibold text-[#86efac]"
          >
            Repeat day
          </button>
        </div>
      ) : null}

      {customizeOpen ? (
        <section className="rounded-2xl border border-white/10 bg-[#191918] p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#9b9993]">Customize plan</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-xs uppercase tracking-wider text-[#9b9993]">
              Goal track
              <select
                value={selectedGoal}
                onChange={(event) => onGoalChange(event.target.value as ResolutionGoal)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#111110] px-3 py-2 text-sm text-white"
              >
                {resolutionGoals.map((item) => (
                  <option key={item} value={item}>
                    {GOAL_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wider text-[#9b9993]">
              Difficulty
              <select
                value={selectedLevel}
                onChange={(event) => onLevelChange(event.target.value as AthleteLevel)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#111110] px-3 py-2 text-sm text-white"
              >
                {athleteLevels.map((item) => (
                  <option key={item} value={item}>
                    {LEVEL_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wider text-[#9b9993]">
              Language
              <select
                value={selectedLanguage}
                onChange={(event) => onLanguageChange(event.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#111110] px-3 py-2 text-sm text-white"
              >
                {LANGUAGE_OPTIONS.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs uppercase tracking-wider text-[#9b9993] md:col-span-2">
              Adaptive / accessibility
              <select
                value={adaptiveMode}
                onChange={(event) => onAdaptiveModeChange(event.target.value as AdaptiveMode)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#111110] px-3 py-2 text-sm text-white"
              >
                {ADAPTIVE_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {ADAPTIVE_MODE_LABELS[mode]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
      ) : null}
    </div>
  );
}
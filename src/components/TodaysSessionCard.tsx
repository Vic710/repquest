"use client";

import { useEffect, useState } from "react";
import { CheckCircleIcon, HeartPulseIcon, TargetIcon } from "@/components/Icons";
import { RecoveryModeCard } from "@/components/RecoveryModeCard";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { formatActiveWorkoutTitle, sessionFromPlanDay } from "@/lib/activeWorkout";
import type { PlanDay, PrescribedExercise } from "@/lib/workoutPlans";
import { dailyChallengeForDate, isDailyChallengeComplete, todayDateKey } from "@/lib/dailyChallenge";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";
import { pluralUnit } from "@/lib/plural";
import type { BeatLastSnapshot, RescueMicroAction } from "@/lib/reminders";
import type { SoreMuscleGroup } from "@/lib/recovery";

function formatPrescription(exercise: PrescribedExercise): string {
  return exercise.targetHoldSeconds
    ? `${exercise.sets}×${exercise.targetHoldSeconds}s`
    : `${exercise.sets}×${exercise.targetReps}`;
}

export function TodaysSessionCard({
  questSets,
  unlockedSkillLabel,
  questTarget,
  adaptiveQuest,
  beatLast,
  onQuickLog,
  challengeCompletedDate,
  onCompleteChallenge,
  challengeBusy,
  onboardingCompleted,
  showSecondaryGoalChip = true,
  onOpenGoalSetup,
  languageCode,
  coachPersona,
  onStartRecovery,
  onRecoveryQuickComplete,
  onAnnounce,
  onOpenExcuseDestroyer,
  dayOnePlan,
  showDayOneHero,
  onStartDayOne,
  onSeeExerciseForm,
}: {
  questSets: number;
  unlockedSkillLabel?: string | null;
  questTarget: number;
  adaptiveQuest: RescueMicroAction;
  beatLast: BeatLastSnapshot;
  onQuickLog: (payload: {
    exerciseId: string;
    exerciseName: string;
    reps: number;
    holdSeconds?: number | null;
  }) => void | Promise<void>;
  challengeCompletedDate: string | null;
  onCompleteChallenge: () => Promise<{ alreadyCompleted: boolean } | void>;
  challengeBusy?: boolean;
  onboardingCompleted: boolean;
  showSecondaryGoalChip?: boolean;
  onOpenGoalSetup: () => void;
  languageCode: LanguageCode;
  coachPersona: CoachPersona;
  onStartRecovery?: (session: ActiveWorkoutSession) => void;
  onRecoveryQuickComplete?: (group: SoreMuscleGroup) => Promise<void>;
  onAnnounce?: (message: string) => void;
  onOpenExcuseDestroyer?: () => void;
  dayOnePlan?: PlanDay | null;
  showDayOneHero?: boolean;
  onStartDayOne?: (session: ActiveWorkoutSession) => void;
  onSeeExerciseForm?: (exercise: PrescribedExercise) => void;
}) {
  const today = todayDateKey();
  const challenge = dailyChallengeForDate(today);
  const challengeDone = isDailyChallengeComplete(challengeCompletedDate, today);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const isHold = adaptiveQuest.holdSeconds != null && adaptiveQuest.holdSeconds > 0;
  const [entryValue, setEntryValue] = useState(
    () => adaptiveQuest.holdSeconds ?? adaptiveQuest.reps ?? 5,
  );

  useEffect(() => {
    setEntryValue(adaptiveQuest.holdSeconds ?? adaptiveQuest.reps ?? 5);
  }, [adaptiveQuest.exerciseId, adaptiveQuest.holdSeconds, adaptiveQuest.reps]);

  const target = Math.max(1, questTarget);
  const setsLine =
    questSets >= target
      ? `${questSets}/${target} quest ${pluralUnit(questSets, "set")} · goal met`
      : `${questSets}/${target} quest ${pluralUnit(questSets, "set")}`;

  const questTitle = isHold
    ? `${adaptiveQuest.exerciseName} · ${entryValue}s hold`
    : `${adaptiveQuest.exerciseName} · ${entryValue} reps`;

  function step(delta: number) {
    setEntryValue((current) => Math.max(1, current + delta));
  }

  function logQuest() {
    void onQuickLog({
      exerciseId: adaptiveQuest.exerciseId,
      exerciseName: adaptiveQuest.exerciseName,
      reps: isHold ? 0 : entryValue,
      holdSeconds: isHold ? entryValue : null,
    });
  }

  const dayOneSession =
    dayOnePlan && showDayOneHero
      ? sessionFromPlanDay(dayOnePlan, languageCode)
      : null;

  const previewExercises = dayOnePlan?.exercises.slice(0, 4) ?? [];

  return (
    <>
      {dayOneSession && onStartDayOne && dayOnePlan ? (
        <section className="rq-card rounded-2xl border border-[#ea580c]/30 bg-[#ea580c]/10 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
            Week 1 · Day 1
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-tight text-[#f5f4f0]">
            {formatActiveWorkoutTitle(dayOneSession.title)}
          </h2>
          <button
            type="button"
            onClick={() => onStartDayOne(dayOneSession)}
            className="rq-btn-primary mt-4 min-h-[56px] w-full rounded-2xl text-base font-bold"
          >
            Start Day 1
          </button>
          {previewExercises.length > 0 ? (
            <div className="mt-4 border-t border-white/[0.08] pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
                Today&apos;s session
              </p>
              <ul className="mt-2 space-y-2">
                {previewExercises.map((exercise) => (
                  <li
                    key={exercise.exerciseId}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="min-w-0 text-[#f5f4f0]">
                      <span className="font-medium">{exercise.name}</span>
                      <span className="ml-1.5 tabular-nums text-[#9b9993]">
                        {formatPrescription(exercise)}
                      </span>
                    </span>
                    {onSeeExerciseForm ? (
                      <button
                        type="button"
                        onClick={() => onSeeExerciseForm(exercise)}
                        className="shrink-0 text-xs font-semibold text-[#ea580c] underline-offset-2 hover:underline"
                      >
                        See form
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
      {!showDayOneHero ? (
      <section className="rq-card rq-glow-hero rq-ambient-radial rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#f5f4f0]">Today&apos;s quest</h2>
        {unlockedSkillLabel ? (
          <span className="rounded-full border border-[#ea580c]/40 bg-[#ea580c]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#ea580c]">
            Unlocked {unlockedSkillLabel}
          </span>
        ) : null}
      </div>
      <p className="mt-1 tabular-nums text-sm text-[#9b9993]">{setsLine}</p>

      <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#111110]/60 p-3">
        <p className="text-sm font-semibold text-[#f5f4f0]">{questTitle}</p>
        <p className="mt-1 text-xs text-[#9b9993]">{beatLast.label}</p>
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Decrease"
            onClick={() => step(-1)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.08] text-xl font-bold text-[#f5f4f0]"
          >
            −
          </button>
          <span className="min-w-[3rem] text-center font-[family-name:var(--font-bebas)] text-4xl tabular-nums text-[#ea580c]">
            {entryValue}
          </span>
          <button
            type="button"
            aria-label="Increase"
            onClick={() => step(1)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.08] text-xl font-bold text-[#f5f4f0]"
          >
            +
          </button>
        </div>
        <div className="mt-3">
          <button
            type="button"
            onClick={logQuest}
            className="rq-btn-primary min-h-[48px] w-full rounded-xl px-4 text-sm font-semibold"
          >
            Log quest set
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={challengeBusy || challengeDone}
          onClick={() => void onCompleteChallenge()}
          className="rq-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-medium tabular-nums"
        >
          <CheckCircleIcon size={16} className="text-[#ea580c]" />
          {challengeDone ? "Challenge done" : `2-min challenge · +25 XP`}
        </button>
        {!onboardingCompleted && showSecondaryGoalChip ? (
          <button
            type="button"
            onClick={onOpenGoalSetup}
            className="rq-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            <TargetIcon size={16} />
            Set 2027 goal
          </button>
        ) : null}
        {onStartRecovery && onRecoveryQuickComplete ? (
          <button
            type="button"
            onClick={() => setRecoveryOpen((value) => !value)}
            className="rq-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            <HeartPulseIcon size={16} />
            5-min recovery
          </button>
        ) : null}
        {onOpenExcuseDestroyer ? (
          <button
            type="button"
            onClick={onOpenExcuseDestroyer}
            className="rq-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            Not today?
          </button>
        ) : null}
      </div>
      <p className="mt-2 text-xs text-[#9b9993]">{challenge.title}</p>
      {recoveryOpen && onStartRecovery && onRecoveryQuickComplete ? (
        <div className="mt-3">
          <RecoveryModeCard
            languageCode={languageCode}
            coachPersona={coachPersona}
            busy={challengeBusy}
            onStartSession={onStartRecovery}
            onQuickComplete={onRecoveryQuickComplete}
            onAnnounce={onAnnounce}
            hideHeader
            defaultOpen
          />
        </div>
      ) : null}
    </section>
      ) : null}
    </>
  );
}
"use client";

import { useEffect, useState } from "react";
import { CheckCircleIcon, HeartPulseIcon, MicIcon, TargetIcon } from "@/components/Icons";
import { RecoveryModeCard } from "@/components/RecoveryModeCard";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { formatActiveWorkoutTitle, sessionFromPlanDay } from "@/lib/activeWorkout";
import type { PlanDay } from "@/lib/workoutPlans";
import { dailyChallengeForDate, isDailyChallengeComplete, todayDateKey } from "@/lib/dailyChallenge";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";
import { pluralUnit } from "@/lib/plural";
import type { BeatLastSnapshot, RescueMicroAction } from "@/lib/reminders";
import type { SoreMuscleGroup } from "@/lib/recovery";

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
  onSpeak,
  speakBusy,
  isRecording,
  dayOnePlan,
  showDayOneHero,
  onStartDayOne,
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
  onSpeak?: () => void;
  speakBusy?: boolean;
  isRecording?: boolean;
  dayOnePlan?: PlanDay | null;
  showDayOneHero?: boolean;
  onStartDayOne?: (session: ActiveWorkoutSession) => void;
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

  return (
    <>
      {dayOneSession && onStartDayOne && dayOnePlan ? (
        <section className="rq-card mb-3 rounded-2xl border border-[#C8F135]/30 bg-[#C8F135]/10 p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8F135]">
            Week 1 · Day 1
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-tight text-[#F4F6F8]">
            {formatActiveWorkoutTitle(dayOneSession.title)}
          </h2>
          <ul className="mt-3 space-y-1 text-sm text-[#94A0B4]">
            {dayOnePlan.exercises.slice(0, 5).map((exercise) => (
              <li key={exercise.exerciseId}>
                {exercise.name} · {exercise.sets}×
                {exercise.targetHoldSeconds
                  ? `${exercise.targetHoldSeconds}s`
                  : exercise.targetReps}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onStartDayOne(dayOneSession)}
            className="rq-btn-primary mt-4 min-h-[56px] w-full rounded-2xl text-base font-bold"
          >
            Start Day 1
          </button>
        </section>
      ) : null}
      <section className="rq-card rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#F4F6F8]">Today&apos;s quest</h2>
        {unlockedSkillLabel ? (
          <span className="rounded-full border border-[#C8F135]/40 bg-[#C8F135]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#C8F135]">
            Unlocked {unlockedSkillLabel}
          </span>
        ) : null}
      </div>
      <p className="mt-1 tabular-nums text-sm text-[#94A0B4]">{setsLine}</p>

      <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#0A0B0E]/60 p-3">
        <p className="text-sm font-semibold text-[#F4F6F8]">{questTitle}</p>
        <p className="mt-1 text-xs text-[#94A0B4]">{beatLast.label}</p>
        <div className="mt-3 flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Decrease"
            onClick={() => step(-1)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.08] text-xl font-bold text-[#F4F6F8]"
          >
            −
          </button>
          <span className="min-w-[3rem] text-center font-[family-name:var(--font-bebas)] text-4xl tabular-nums text-[#C8F135]">
            {entryValue}
          </span>
          <button
            type="button"
            aria-label="Increase"
            onClick={() => step(1)}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/[0.08] text-xl font-bold text-[#F4F6F8]"
          >
            +
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={logQuest}
            className="rq-btn-primary min-h-[48px] flex-1 rounded-xl px-4 text-sm font-semibold"
          >
            Log quest set
          </button>
          {onSpeak ? (
            <button
              type="button"
              onClick={onSpeak}
              disabled={speakBusy}
              className={`flex min-h-[48px] min-w-[48px] shrink-0 flex-col items-center justify-center rounded-xl border px-2 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[#C8F135]/50 disabled:opacity-50 ${
                isRecording
                  ? "border-red-400/50 bg-red-500/20 text-red-100"
                  : "border-[#C8F135]/40 bg-[#C8F135]/10 text-[#eaffb0]"
              }`}
              aria-label={isRecording ? "Stop speaking" : "Speak to log a set"}
            >
              <MicIcon size={20} />
              <span className="mt-0.5 text-[10px] leading-none sm:text-xs">Speak</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={challengeBusy || challengeDone}
          onClick={() => void onCompleteChallenge()}
          className="rq-btn-secondary inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-xs font-medium tabular-nums"
        >
          <CheckCircleIcon size={16} className="text-[#C8F135]" />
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
      <p className="mt-2 text-xs text-[#94A0B4]">{challenge.title}</p>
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
    </>
  );
}
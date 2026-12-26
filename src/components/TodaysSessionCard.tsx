"use client";

import { useEffect, useState } from "react";
import { CheckCircleIcon, HeartPulseIcon, TargetIcon } from "@/components/Icons";
import { RecoveryModeCard } from "@/components/RecoveryModeCard";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { dailyChallengeForDate, isDailyChallengeComplete, todayDateKey } from "@/lib/dailyChallenge";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";
import { pluralUnit } from "@/lib/plural";
import type { BeatLastSnapshot, RescueMicroAction } from "@/lib/reminders";
import type { SoreMuscleGroup } from "@/lib/recovery";

export function TodaysSessionCard({
  setsToday,
  dailyTargetSets,
  adaptiveQuest,
  beatLast,
  onQuickLog,
  challengeCompletedDate,
  onCompleteChallenge,
  challengeBusy,
  onboardingCompleted,
  onOpenGoalSetup,
  languageCode,
  coachPersona,
  onStartRecovery,
  onRecoveryQuickComplete,
  onAnnounce,
  onOpenExcuseDestroyer,
}: {
  setsToday: number;
  dailyTargetSets: number;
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
  onOpenGoalSetup: () => void;
  languageCode: LanguageCode;
  coachPersona: CoachPersona;
  onStartRecovery?: (session: ActiveWorkoutSession) => void;
  onRecoveryQuickComplete?: (group: SoreMuscleGroup) => Promise<void>;
  onAnnounce?: (message: string) => void;
  onOpenExcuseDestroyer?: () => void;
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

  const setsLine =
    dailyTargetSets > 0 && setsToday >= dailyTargetSets
      ? `${setsToday} ${pluralUnit(setsToday, "set")} · goal met`
      : `${setsToday}/${dailyTargetSets} ${pluralUnit(setsToday, "set")} logged`;

  const questTitle = isHold
    ? `Log today's quest: ${adaptiveQuest.exerciseName} · ${entryValue}s`
    : `Log today's quest: ${adaptiveQuest.exerciseName} · ${entryValue} reps`;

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

  return (
    <section className="rq-card rounded-2xl p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">
        Today&apos;s session
      </p>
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
        <button
          type="button"
          onClick={logQuest}
          className="rq-btn-primary mt-3 min-h-[48px] w-full rounded-xl px-4 text-sm font-semibold"
        >
          Log quest set
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={challengeBusy || challengeDone}
          onClick={() => void onCompleteChallenge()}
          className="rq-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium tabular-nums"
        >
          <CheckCircleIcon size={16} className="text-[#C8F135]" />
          {challengeDone ? "Challenge done" : `2-min challenge · +25 XP`}
        </button>
        {!onboardingCompleted ? (
          <button
            type="button"
            onClick={onOpenGoalSetup}
            className="rq-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            <TargetIcon size={16} />
            Set 2027 goal
          </button>
        ) : null}
        {onStartRecovery && onRecoveryQuickComplete ? (
          <button
            type="button"
            onClick={() => setRecoveryOpen((value) => !value)}
            className="rq-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            <HeartPulseIcon size={16} />
            5-min recovery
          </button>
        ) : null}
        {onOpenExcuseDestroyer ? (
          <button
            type="button"
            onClick={onOpenExcuseDestroyer}
            className="rq-btn-secondary inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3 text-xs font-medium"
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
  );
}
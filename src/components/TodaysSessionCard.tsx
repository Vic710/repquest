"use client";

import { useState } from "react";
import { CheckCircleIcon, HeartPulseIcon, TargetIcon } from "@/components/Icons";
import { RecoveryModeCard } from "@/components/RecoveryModeCard";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { dailyChallengeForDate, isDailyChallengeComplete, todayDateKey } from "@/lib/dailyChallenge";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";
import { pluralUnit } from "@/lib/plural";
import type { SoreMuscleGroup } from "@/lib/recovery";

export function TodaysSessionCard({
  setsToday,
  dailyTargetSets,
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
  onQuickLog: () => void;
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

  const setsLine =
    dailyTargetSets > 0 && setsToday >= dailyTargetSets
      ? `${setsToday} ${pluralUnit(setsToday, "set")} · goal met`
      : `${setsToday}/${dailyTargetSets} ${pluralUnit(setsToday, "set")} logged`;

  return (
    <section className="rq-card rounded-2xl p-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">
        Today&apos;s session
      </p>
      <p className="mt-1 tabular-nums text-sm text-[#94A0B4]">{setsLine}</p>
      <button
        type="button"
        onClick={onQuickLog}
        className="rq-btn-primary mt-4 min-h-[48px] w-full rounded-xl px-4 text-sm font-semibold"
      >
        Quick log: 10 push-ups
      </button>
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
"use client";

import { useMemo, useState } from "react";
import { CheckCircleIcon } from "@/components/Icons";
import {
  dailyChallengeForDate,
  isDailyChallengeComplete,
  todayDateKey,
} from "@/lib/dailyChallenge";

interface DailyChallengeCardProps {
  completedDate: string | null;
  busy?: boolean;
  onComplete: () => Promise<{ alreadyCompleted: boolean } | void>;
}

export function DailyChallengeCard({
  completedDate,
  busy = false,
  onComplete,
}: DailyChallengeCardProps) {
  const today = useMemo(() => todayDateKey(), []);
  const challenge = useMemo(() => dailyChallengeForDate(today), [today]);
  const done = isDailyChallengeComplete(completedDate, today);
  const [claiming, setClaiming] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const targetSeconds = challenge.holdSeconds ?? challenge.durationSeconds;

  async function completeNow() {
    setClaiming(true);
    try {
      await onComplete();
    } finally {
      setClaiming(false);
      setSecondsLeft(null);
    }
  }

  function startTimer() {
    const started = Date.now();
    setSecondsLeft(targetSeconds);
    const tick = () => {
      const left = Math.max(0, targetSeconds - Math.floor((Date.now() - started) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        void completeNow();
        return;
      }
      window.setTimeout(tick, 250);
    };
    window.setTimeout(tick, 250);
  }

  return (
    <section className="w-full max-w-full rounded-xl border border-white/10 bg-[#191918] px-3 py-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
            Daily challenge
          </p>
          <p className="text-sm font-semibold text-[#f5f4f0]">{challenge.title}</p>
          <p className="text-[10px] text-[#9b9993]">
            {challenge.holdSeconds
              ? `${challenge.holdSeconds}s hold`
              : `${challenge.reps} reps`}{" "}
            · about 30s · +25 XP
          </p>
        </div>
        {done ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
            <CheckCircleIcon size={14} />
            Done
          </span>
        ) : null}
      </div>
      {done ? null : (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy || claiming || secondsLeft != null}
            onClick={() => void completeNow()}
            className="rq-btn-primary min-h-[44px] rounded-xl px-3 text-xs font-bold disabled:opacity-50"
          >
            {claiming ? "…" : "Complete"}
          </button>
          <button
            type="button"
            disabled={busy || claiming || secondsLeft != null}
            onClick={() => startTimer()}
            className="min-h-[44px] rounded-xl border border-white/15 bg-[#232321] px-3 text-xs font-bold text-[#f5f4f0] disabled:opacity-50"
          >
            {secondsLeft != null ? `${secondsLeft}s` : "Start timer"}
          </button>
        </div>
      )}
    </section>
  );
}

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

  return (
    <section className="flex w-full max-w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#191918] px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
          Daily quest
        </p>
        <p className="truncate text-sm font-semibold text-[#f5f4f0]">{challenge.title}</p>
        <p className="text-[10px] text-[#9b9993]">~2 min · +25 XP</p>
      </div>
      {done ? (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
          <CheckCircleIcon size={14} />
          Done
        </span>
      ) : (
        <button
          type="button"
          disabled={busy || claiming}
          onClick={() => {
            setClaiming(true);
            void onComplete().finally(() => setClaiming(false));
          }}
          className="rq-btn-primary shrink-0 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-50"
        >
          {claiming ? "…" : "Complete"}
        </button>
      )}
    </section>
  );
}
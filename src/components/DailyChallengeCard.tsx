"use client";

import { useMemo, useState } from "react";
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
    <section className="rq-card w-full max-w-full overflow-x-hidden rounded-[28px] border border-[#C8F135]/25 bg-[var(--surface-2)] p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-[#C8F135]">Daily 2-min micro-challenge</p>
      <h3 className="mt-1 font-[family-name:var(--font-bebas)] text-2xl leading-tight text-[#f4f7fb]">
        {challenge.title}
      </h3>
      <p className="mt-1 text-xs text-[#94A0B4]">~2 minutes · +25 XP · counts toward today&apos;s streak</p>
      {done ? (
        <div className="mt-3 flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#C8F135]/40 bg-[var(--accent-soft)] px-4 py-3 text-sm font-semibold text-[#C8F135]">
          Completed today ✓
        </div>
      ) : (
        <button
          type="button"
          disabled={busy || claiming}
          onClick={() => {
            setClaiming(true);
            void onComplete().finally(() => setClaiming(false));
          }}
          className="mt-3 min-h-[48px] w-full max-w-full rounded-2xl bg-[#C8F135] px-4 py-3 text-sm font-bold text-[#0A0C10] disabled:opacity-50"
        >
          {claiming ? "Logging…" : "Complete Challenge (+25 XP)"}
        </button>
      )}
    </section>
  );
}
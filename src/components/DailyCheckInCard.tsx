"use client";

import { useState } from "react";

export function DailyCheckInCard({
  todayKind,
  restDaysRemaining,
  restDayCap,
  busy = false,
  onCheckIn,
}: {
  todayKind: "trained" | "rest" | null;
  restDaysRemaining: number;
  restDayCap: number;
  busy?: boolean;
  onCheckIn: (kind: "trained" | "rest") => Promise<void>;
}) {
  const [pending, setPending] = useState<"trained" | "rest" | null>(null);
  const locked = busy || pending != null;

  async function submit(kind: "trained" | "rest") {
    setPending(kind);
    try {
      await onCheckIn(kind);
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="rounded-xl border border-white/10 bg-[#191918] px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
            Today
          </p>
          <p className="text-sm font-semibold text-[#f5f4f0]">
            {todayKind === "trained"
              ? "Logged as trained"
              : todayKind === "rest"
                ? "Logged as a rest day"
                : "Did you train?"}
          </p>
        </div>
        <p className="text-[10px] text-[#9b9993]">
          Rest {restDaysRemaining}/{restDayCap} left
        </p>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={locked || todayKind === "trained"}
          onClick={() => void submit("trained")}
          className={`min-h-[44px] rounded-xl px-3 text-xs font-bold ${
            todayKind === "trained"
              ? "bg-[#2e9e5b] text-white"
              : "rq-btn-primary"
          } disabled:opacity-60`}
        >
          {pending === "trained" ? "…" : "I trained"}
        </button>
        <button
          type="button"
          disabled={locked || todayKind === "trained" || (todayKind !== "rest" && restDaysRemaining <= 0)}
          onClick={() => void submit("rest")}
          className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold ${
            todayKind === "rest"
              ? "border-[#2e9e5b]/40 bg-[#2e9e5b]/15 text-emerald-200"
              : "border-white/15 bg-[#232321] text-[#f5f4f0]"
          } disabled:opacity-50`}
        >
          {pending === "rest" ? "…" : "Rest day"}
        </button>
      </div>
    </section>
  );
}

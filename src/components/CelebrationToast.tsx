"use client";

import { useEffect } from "react";
import type { CelebrationKind } from "@/lib/habit";

const COPY: Record<CelebrationKind, string> = {
  pr: "New PR!",
  quest: "Quest Complete!",
  skill: "Skill Unlocked!",
  rank: "Rank Up!",
};

const MARK: Record<CelebrationKind, string> = {
  pr: "🏆",
  quest: "🔥",
  skill: "⚡",
  rank: "👑",
};

export function CelebrationToast({
  kinds,
  onDone,
}: {
  kinds: CelebrationKind[];
  onDone: () => void;
}) {
  useEffect(() => {
    if (kinds.length === 0) return;
    const timer = window.setTimeout(onDone, 2800);
    return () => window.clearTimeout(timer);
  }, [kinds, onDone]);

  if (kinds.length === 0) return null;

  return (
    <div className="pointer-events-none fixed left-1/2 top-16 z-50 flex w-[min(100%,22rem)] -translate-x-1/2 justify-center px-4 sm:top-20">
      <div className="rq-celebrate relative w-full overflow-hidden rounded-2xl border border-[#b8ff2c]/40 bg-[#121722]/95 px-3 py-2 text-center text-xs font-semibold text-[#eaffb0] shadow-2xl sm:text-sm sm:py-2.5">
        <span className="rq-sparkles" aria-hidden="true" />
        {kinds.map((kind) => (
          <p key={kind}>
            {MARK[kind]} {COPY[kind]}
          </p>
        ))}
      </div>
    </div>
  );
}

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
    <div className="pointer-events-none fixed bottom-44 inset-x-3 z-50 flex justify-center md:bottom-24 md:left-auto md:right-5 md:top-auto md:inset-x-auto">
      <div className="rq-celebrate relative overflow-hidden rounded-2xl border border-[#b8ff2c]/40 bg-[#121722] px-4 py-2 text-sm font-semibold text-[#eaffb0] shadow-2xl md:py-3">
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

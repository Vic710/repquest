"use client";

import { useEffect } from "react";
import { FlameIcon, TrophyIcon, ZapIcon } from "@/components/Icons";
import type { CelebrationKind } from "@/lib/habit";

const COPY: Record<CelebrationKind, string> = {
  pr: "New PR!",
  quest: "Quest Complete!",
  skill: "Skill Unlocked!",
  rank: "Rank Up!",
};

function CelebrationMark({ kind }: { kind: CelebrationKind }) {
  const className = "inline-block align-middle mr-1 text-[#C8F135]";
  switch (kind) {
    case "pr":
    case "rank":
      return <TrophyIcon size={16} className={className} />;
    case "quest":
      return <FlameIcon size={16} className={className} />;
    case "skill":
      return <ZapIcon size={16} className={className} />;
  }
}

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
    <div className="pointer-events-none fixed bottom-24 left-1/2 z-50 flex w-[min(100%,22rem)] -translate-x-1/2 justify-center px-4 sm:bottom-auto sm:top-28">
      <div className="relative w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#12151C]/95 px-3 py-2 text-center text-xs font-semibold text-[#F4F6F8] shadow-2xl sm:text-sm sm:py-2.5">
        {kinds.map((kind) => (
          <p key={kind} className="inline-flex items-center justify-center gap-1">
            <CelebrationMark kind={kind} />
            {COPY[kind]}
          </p>
        ))}
      </div>
    </div>
  );
}

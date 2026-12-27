"use client";

import { useEffect } from "react";
import { FlameIcon, TrophyIcon, ZapIcon } from "@/components/Icons";
import type { CelebrationKind } from "@/lib/habit";
import { triggerHaptic } from "@/lib/haptics";

const COPY: Record<CelebrationKind, string> = {
  pr: "New PR!",
  quest: "Quest Complete!",
  skill: "Skill Unlocked!",
  rank: "Rank Up!",
};

function CelebrationMark({ kind }: { kind: CelebrationKind }) {
  const className =
    kind === "quest"
      ? "inline-block align-middle mr-1 text-[var(--warning)]"
      : "inline-block align-middle mr-1 text-[#C8F135]";
  switch (kind) {
    case "pr":
    case "rank":
      return <TrophyIcon size={18} className={className} />;
    case "quest":
      return <FlameIcon size={18} className={className} />;
    case "skill":
      return <ZapIcon size={18} className={className} />;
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
    if (kinds.includes("pr")) triggerHaptic("pr");
    else if (kinds.includes("rank")) triggerHaptic("rankup");
    else triggerHaptic("log");
    const timer = window.setTimeout(onDone, 2800);
    return () => window.clearTimeout(timer);
  }, [kinds, onDone]);

  if (kinds.length === 0) return null;

  const punchy = kinds.some((kind) => kind === "pr" || kind === "rank");

  return (
    <div className="pointer-events-none fixed bottom-[calc(7.5rem+env(safe-area-inset-bottom,0px))] left-1/2 z-[55] flex w-fit max-w-[calc(100vw-2rem)] -translate-x-1/2 justify-center md:bottom-8">
      <div
        className={`rq-celebration-toast relative min-w-0 overflow-hidden rounded-2xl border px-3 py-2.5 text-center text-xs font-bold sm:text-sm ${
          punchy
            ? "border-[#C8F135]/55 bg-[#12151C] text-[#C8F135]"
            : "border-white/[0.08] bg-[#12151C]/95 text-[#F4F6F8]"
        }`}
      >
        {kinds.map((kind) => (
          <p key={kind} className="inline-flex items-center justify-center gap-1 tracking-wide">
            <CelebrationMark kind={kind} />
            {COPY[kind]}
          </p>
        ))}
      </div>
    </div>
  );
}
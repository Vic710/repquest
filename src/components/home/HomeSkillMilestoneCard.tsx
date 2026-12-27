"use client";

import type { SkillRoadmapEntry } from "@/lib/skillRoadmap";
import { getNode } from "@/data/calisthenics-kb";

export function HomeSkillMilestoneCard({
  entry,
  onOpenSkillWeb,
}: {
  entry: SkillRoadmapEntry | null;
  onOpenSkillWeb: () => void;
}) {
  const node = entry ? getNode(entry.nodeId) : null;
  const title = node?.name ?? "Skill Web";
  const benchmark = entry?.benchmarkLabel ?? "Log sets to unlock the next node";
  const progress = entry ? Math.round(entry.progress * 100) : 0;
  const clamped = Math.min(100, Math.max(0, progress));

  return (
    <article className="rq-card rounded-2xl p-4">
      <p className="rq-eyebrow text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ea580c]">
        Next milestone
      </p>
      <p className="mt-1 font-[family-name:var(--font-bebas)] text-2xl leading-none text-[#f5f4f0]">
        {title}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-[#9b9993]">{benchmark}</p>
      <div className="mt-3">
        <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">
          <span>Progress</span>
          <span className="tabular-nums text-[#f5f4f0]">{clamped}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#232321]">
          <div
            className="h-full rounded-full bg-[#2e9e5b] transition-[width] duration-500"
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={onOpenSkillWeb}
        className="mt-3 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#232321] px-4 text-sm font-semibold text-[#f5f4f0]"
      >
        Open Skill Web →
      </button>
    </article>
  );
}
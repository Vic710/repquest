"use client";

import { ShieldIcon, TargetIcon } from "@/components/Icons";
import {
  buildStrengthStandardResults,
  type StrengthStandardResult,
} from "@/lib/strengthStandards";
import type { ExercisePrSummary } from "@/lib/progress";
import { pluralUnit } from "@/lib/plural";

function StandardCard({ row }: { row: StrengthStandardResult }) {
  const { standard, tier, metric, tierProgress, nextTier, gap, verifiedPr } = row;
  const unit = standard.kind === "hold" ? "s" : " reps";
  const metricLabel =
    standard.kind === "hold" ? `${metric}${unit}` : `${metric}${unit.trim()}`;

  return (
    <li className="rounded-2xl border border-white/[0.08] bg-[#12151C] p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-[#F4F6F8]">{standard.label}</p>
        <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-[#94A0B4]">
          {verifiedPr ? <ShieldIcon size={14} className="text-[#C8F135]" /> : <TargetIcon size={14} />}
          {tier}
        </span>
      </div>
      <p className="mt-1 tabular-nums text-xs text-[#94A0B4]">
        Current PR · <span className="text-[#F4F6F8]">{metricLabel}</span>
        {verifiedPr ? " · video verified" : ""}
      </p>
      {nextTier && gap != null ? (
        <p className="mt-1 text-xs text-[#94A0B4]">
          {standard.kind === "hold"
            ? `${gap} ${pluralUnit(gap, "second")} to ${nextTier}`
            : `${gap} ${pluralUnit(gap, "rep")} to ${nextTier}`}
        </p>
      ) : (
        <p className="mt-1 text-xs text-[#94A0B4]">Elite tier — keep the standard high.</p>
      )}
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-[#C8F135] transition-all"
          style={{ width: `${Math.round(tierProgress * 100)}%` }}
        />
      </div>
    </li>
  );
}

export function StrengthStandardsPanel({ prBoard }: { prBoard: ExercisePrSummary[] }) {
  const results = buildStrengthStandardResults(prBoard);

  return (
    <article className="rq-card rounded-2xl p-5">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">
        Strength standards
      </p>
      <h2 className="mt-1 text-lg font-semibold text-[#F4F6F8]">
        Calisthenics benchmarks
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-[#94A0B4]">
        Transparent rep and hold tiers inspired by common bodyweight strength tables — your
        numbers only, no fake leaderboards.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {results.length === 0 ? (
          <li className="text-sm text-[#94A0B4] sm:col-span-2">
            Log push, pull, squat, dip, plank, or L-sit work to see where you land.
          </li>
        ) : (
          results.map((row) => <StandardCard key={row.standard.id} row={row} />)
        )}
      </ul>
    </article>
  );
}
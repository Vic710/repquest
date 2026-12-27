"use client";

import {
  buildMatchedPlanPreview,
  formatPrescriptionLine,
} from "@/lib/matchedPlanPreview";
import type { OnboardingDraft } from "@/lib/onboardingFlow";

export function MatchedPlanPreviewCard({ draft }: { draft: OnboardingDraft }) {
  const preview = buildMatchedPlanPreview(draft);

  return (
    <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#191918] p-4">
      <p className="text-xs font-semibold uppercase tracking-wider text-[#ea580c]">
        Your matched plan
      </p>
      <p className="mt-1 text-lg font-semibold text-[#f5f4f0]">{preview.planTitle}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-[#9b9993]">
        <li>
          <span className="text-[#f5f4f0]">Cadence</span> · {preview.weeklyCadence} ·{" "}
          {preview.sessionMinutes} min / session
        </li>
        <li>
          <span className="text-[#f5f4f0]">Equipment</span> · {preview.equipmentLabel}
        </li>
        <li>
          <span className="text-[#f5f4f0]">Level</span> · {preview.levelLabel}
          {preview.adaptiveLabel ? ` · ${preview.adaptiveLabel}` : ""}
        </li>
      </ul>
      <div className="mt-4 border-t border-white/[0.06] pt-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9b9993]">
          Day 1 · {preview.dayOneFocusTitle}
        </p>
        <ul className="mt-2 space-y-1 text-sm text-[#9b9993]">
          {preview.previewExercises.map((exercise) => (
            <li key={exercise.exerciseId} className="text-[#f5f4f0]">
              {formatPrescriptionLine(exercise)}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
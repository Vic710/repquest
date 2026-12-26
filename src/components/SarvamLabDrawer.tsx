"use client";

import { useEffect } from "react";
import { SlidersIcon, XIcon } from "@/components/Icons";
import { ToolsDeveloperPanel } from "@/components/PipelineStrip";
import { ClonedVoiceToggle } from "@/components/ClonedVoiceToggle";
import { SarvamStudioPanel } from "@/components/SarvamStudioPanel";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { isLanguageCode } from "@/lib/languages";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { LanguageCode } from "@/lib/types";

export function SarvamLabDrawer({
  open,
  languageCode,
  onClose,
  onRefreshState,
  onStartWorkout,
  onResetDemo,
}: {
  open: boolean;
  languageCode: LanguageCode;
  onClose: () => void;
  onRefreshState?: (state: AthleteSnapshot) => void;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
  onResetDemo?: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const studioLanguage = isLanguageCode(languageCode) ? languageCode : "en-IN";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center overflow-hidden md:items-center md:p-4">
      <button
        type="button"
        aria-label="Close Tools"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sarvam-lab-title"
        className="relative flex max-h-[min(92vh,900px)] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-white/[0.08] bg-[#12151C] shadow-2xl md:max-w-2xl md:rounded-2xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">RepQuest</p>
            <h2
              id="sarvam-lab-title"
              className="mt-0.5 flex items-center gap-2 truncate text-lg font-semibold text-[#F4F6F8]"
            >
              <SlidersIcon size={18} className="text-[#94A0B4]" />
              Tools
            </h2>
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            <ClonedVoiceToggle
              onCloneClick={() => {
                document.getElementById("voice-clone-studio")?.scrollIntoView({ behavior: "smooth" });
              }}
            />
            <button
              type="button"
              onClick={onClose}
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-white/10 text-[#94A0B4] focus-visible:ring-2 focus-visible:ring-[#C8F135]/40"
            >
              <XIcon size={18} />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-3">
          <SarvamStudioPanel
            languageCode={studioLanguage}
            onRefreshState={onRefreshState}
            onStartWorkout={onStartWorkout}
          />
          {onResetDemo ? <ToolsDeveloperPanel onResetDemo={onResetDemo} /> : null}
        </div>
      </div>
    </div>
  );
}
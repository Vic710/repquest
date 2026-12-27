"use client";

import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import { OverlayBackdrop, OverlayBackButton } from "@/components/OverlayChrome";
import { SlidersIcon } from "@/components/Icons";
import { ToolsDeveloperPanel } from "@/components/PipelineStrip";
import { ClonedVoiceToggle } from "@/components/ClonedVoiceToggle";
import { CoachVoicePicker } from "@/components/CoachVoicePicker";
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
  onStartTour,
}: {
  open: boolean;
  languageCode: LanguageCode;
  onClose: () => void;
  onRefreshState?: (state: AthleteSnapshot) => void;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
  onResetDemo?: () => void;
  onStartTour?: () => void;
}) {
  useOverlayBackNav(open, onClose, "sarvam-lab-drawer");

  if (!open) return null;

  const studioLanguage = isLanguageCode(languageCode) ? languageCode : "en-IN";

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center overflow-hidden md:items-center md:p-4">
      <OverlayBackdrop onClose={onClose} label="Close Tools" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tools and settings"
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
            <OverlayBackButton onClose={onClose} label="Close Tools" />
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-3 py-3">
          {onStartTour ? (
            <button
              type="button"
              onClick={onStartTour}
              className="mb-3 min-h-[44px] w-full rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10]"
            >
              Take App Tour
            </button>
          ) : null}
          <CoachVoicePicker languageCode={studioLanguage} />
          <SarvamStudioPanel
            languageCode={studioLanguage}
            onRefreshState={onRefreshState}
            onStartWorkout={onStartWorkout}
          />
          {onResetDemo ? (
            <details className="mt-4 rounded-2xl border border-white/[0.08] bg-black/20 px-3 py-2">
              <summary className="cursor-pointer py-2 text-sm font-semibold text-[#94A0B4]">
                About / Demo
              </summary>
              <div className="border-t border-white/[0.06] pt-2">
                <ToolsDeveloperPanel onResetDemo={onResetDemo} />
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}
"use client";

import { useEffect } from "react";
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
}: {
  open: boolean;
  languageCode: LanguageCode;
  onClose: () => void;
  onRefreshState?: (state: AthleteSnapshot) => void;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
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
        aria-label="Close AI Tools"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sarvam-lab-title"
        className="relative flex max-h-[min(92vh,900px)] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-fuchsia-400/30 bg-[#090c12] shadow-[0_0_48px_rgba(217,70,239,0.2)] md:max-w-2xl md:rounded-[28px]"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-[0.24em] text-fuchsia-300">RepQuest</p>
            <h2
              id="sarvam-lab-title"
              className="truncate font-[family-name:var(--font-bebas)] text-3xl leading-none text-white"
            >
              ✨ AI Tools
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-white/15 text-lg font-bold focus-visible:ring-2 focus-visible:ring-fuchsia-400"
          >
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-3">
          <SarvamStudioPanel
            languageCode={studioLanguage}
            onRefreshState={onRefreshState}
            onStartWorkout={onStartWorkout}
          />
        </div>
      </div>
    </div>
  );
}
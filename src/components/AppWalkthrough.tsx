"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarIcon,
  GitBranchIcon,
  HomeIcon,
  SlidersIcon,
  TargetIcon,
} from "@/components/Icons";
import type { ComponentType } from "react";
import { OverlayBackdrop, OverlayBackButton } from "@/components/OverlayChrome";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import type { AppView } from "@/lib/rqBackNav";

export const WALKTHROUGH_SEEN_KEY = "rq_walkthrough_seen_v1";

type Step = {
  id: string;
  title: string;
  body: string;
  sarvam: string;
  Icon: ComponentType<{ size?: number }>;
  jumpTab?: AppView;
  jumpLabel?: string;
};

const STEPS: Step[] = [
  {
    id: "home",
    title: "Home & Voice Coach",
    body: "Log sets by voice or taps in your language. Your coach updates streaks, quests, and speaks cues back after each set.",
    sarvam: "Voice logging and coach replies stay on RepQuest — no spreadsheets required.",
    Icon: HomeIcon,
    jumpTab: "dashboard",
    jumpLabel: "Open Home",
  },
  {
    id: "plan",
    title: "30-Day Guided Plan",
    body: "Follow a structured daily progression with set logging, rest timer, and spoken cues between exercises.",
    sarvam: "Spoken rest cues and clear set targets keep each session moving without guesswork.",
    Icon: CalendarIcon,
    jumpTab: "plan",
    jumpLabel: "Open Plan",
  },
  {
    id: "form",
    title: "Form Guide & Live AI Check",
    body: "Watch verified coach breakdowns in 3D, then switch to live pose checks or proof-of-rep video verification in one place.",
    sarvam: "Live camera checks help you spot angles to fix before they become bad habits.",
    Icon: TargetIcon,
    jumpTab: "tutorial",
    jumpLabel: "Open Form Guide",
  },
  {
    id: "skills",
    title: "Skill Web & Progress",
    body: "Explore your calisthenics skill tree, personal records, and a weekly AI coach debrief on what to sharpen next.",
    sarvam: "Your weekly brief highlights streaks, PRs, and what to sharpen next.",
    Icon: GitBranchIcon,
    jumpTab: "tree",
    jumpLabel: "Open Skills",
  },
  {
    id: "tools",
    title: "Tools & Voice Studio",
    body: "Swap natural coach voices, clone your own tone, scan whiteboard workouts, or replay this tour anytime.",
    sarvam: "Swap coach voice, scan a whiteboard workout, or replay this tour anytime.",
    Icon: SlidersIcon,
    jumpLabel: "Open Tools",
  },
];

function markWalkthroughSeen(): void {
  try {
    window.localStorage.setItem(WALKTHROUGH_SEEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

/** Close overlay first, then navigate — avoids popstate undoing the tab change. */
export function scheduleWalkthroughJump(actions: {
  onClose: () => void;
  navigate: () => void;
}): void {
  actions.onClose();
  window.setTimeout(actions.navigate, 0);
}

export function hasSeenWalkthrough(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(WALKTHROUGH_SEEN_KEY) === "1";
  } catch {
    return true;
  }
}

export function AppWalkthrough({
  open,
  onClose,
  onJumpToTab,
  onOpenTools,
}: {
  open: boolean;
  onClose: () => void;
  onJumpToTab?: (tab: AppView) => void;
  onOpenTools?: () => void;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex]!;
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  const dismiss = useCallback(() => {
    markWalkthroughSeen();
    onClose();
  }, [onClose]);

  useOverlayBackNav(open, dismiss, "app-walkthrough");

  if (!open) return null;

  const isLast = stepIndex >= STEPS.length - 1;

  function goNext() {
    if (isLast) {
      dismiss();
      return;
    }
    setStepIndex((current) => Math.min(STEPS.length - 1, current + 1));
  }

  function goBack() {
    setStepIndex((current) => Math.max(0, current - 1));
  }

  function skip() {
    dismiss();
  }

  function jump() {
    markWalkthroughSeen();
    const tab = step.jumpTab;
    const openTools = step.id === "tools";
    scheduleWalkthroughJump({
      onClose,
      navigate: () => {
        if (openTools) onOpenTools?.();
        else if (tab) onJumpToTab?.(tab);
      },
    });
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center overflow-hidden p-0 sm:items-center sm:p-4">
      <OverlayBackdrop onClose={skip} label="Close walkthrough" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="RepQuest walkthrough"
        className="relative flex max-h-[min(92vh,640px)] w-full max-w-lg flex-col overflow-hidden rounded-t-[28px] border border-[#C8F135]/25 bg-[#12151C] shadow-2xl sm:rounded-2xl"
      >
        <div className="shrink-0 border-b border-white/[0.08] px-4 py-3">
          <div className="mb-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[#C8F135] transition-[width] duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs font-semibold text-[#C8F135]">
            Step {stepIndex + 1} of {STEPS.length}
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#C8F135]/15 text-[#C8F135]">
            <step.Icon size={26} aria-hidden />
          </div>
          <h2 className="mt-4 font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#F4F6F8]">
            {step.title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#d7e0ee]">{step.body}</p>
          <p className="mt-3 text-xs leading-relaxed text-[#94A0B4]">{step.sarvam}</p>
          {step.jumpLabel ? (
            <button
              type="button"
              onClick={jump}
              className="mt-4 min-h-[44px] w-full rounded-full border border-[#C8F135]/35 bg-[#C8F135]/10 px-4 text-sm font-semibold text-[#eaffb0]"
            >
              {step.jumpLabel}
            </button>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-white/[0.08] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
          <button
            type="button"
            onClick={skip}
            className="min-h-[44px] rounded-full border border-white/15 px-4 text-sm font-semibold text-[#94A0B4]"
          >
            Skip
          </button>
          {stepIndex > 0 ? (
            <button
              type="button"
              onClick={goBack}
              className="min-h-[44px] flex-1 rounded-full border border-white/15 px-4 text-sm font-semibold text-[#F4F6F8] sm:flex-none"
            >
              Back
            </button>
          ) : null}
          <button
            type="button"
            onClick={goNext}
            className="min-h-[44px] flex-1 rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10] sm:flex-none"
          >
            {isLast ? "Start training" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
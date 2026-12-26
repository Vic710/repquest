"use client";

import { useId, useState } from "react";
import { WarmupTimer } from "@/components/WarmupTimer";
import type { LanguageCode } from "@/lib/types";

export function WarmupCollapsibleCard({ languageCode }: { languageCode: LanguageCode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <article className="mb-4 overflow-x-hidden rounded-[28px] border border-white/10 bg-[#0d1118]/90 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.35)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-2xl text-left focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        <div className="min-w-0 flex-1">
          <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Before you train</p>
          <h2 className="font-[family-name:var(--font-bebas)] text-3xl leading-none">
            3-Min Joint Warm-Up
          </h2>
        </div>
        <span
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 text-xl font-bold"
          aria-hidden
        >
          {open ? "−" : "+"}
        </span>
      </button>
      {!open ? (
        <p className="mt-2 text-sm leading-6 text-[#93a0b5]">
          Push &amp; wrist prep, pull &amp; scapular prep, or legs &amp; core mobility — tap to expand and
          run with Bulbul voice cues.
        </p>
      ) : null}
      {open ? (
        <div id={panelId} className="mt-3 overflow-x-hidden border-t border-white/10 pt-3">
          <WarmupTimer languageCode={languageCode} embedded />
        </div>
      ) : null}
    </article>
  );
}
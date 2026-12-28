"use client";

import { useEffect, useState } from "react";
import {
  readCricketPrCommentaryEnabled,
  writeCricketPrCommentaryEnabled,
} from "@/lib/cricketPrCommentary";

export function CoachSettingsCard({
  onPreviewCoachCall,
}: {
  onPreviewCoachCall?: () => void;
}) {
  const [cricketOn, setCricketOn] = useState(false);

  useEffect(() => {
    setCricketOn(readCricketPrCommentaryEnabled());
  }, []);

  function toggleCricket() {
    const next = !cricketOn;
    setCricketOn(next);
    writeCricketPrCommentaryEnabled(next);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-[#f5f4f0]">Coach &amp; audio</p>
      <p className="text-xs text-[#9b9993]">
        Low-key coach check-ins and optional PR commentary — no banners or badges.
      </p>
      {onPreviewCoachCall ? (
        <button
          type="button"
          onClick={onPreviewCoachCall}
          className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#232321] px-4 text-left text-sm font-semibold text-[#f5f4f0] focus-visible:ring-2 focus-visible:ring-[#ea580c]/40"
        >
          Preview coach call
        </button>
      ) : null}
      <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#191918]/80 px-4 py-2">
        <span className="text-sm text-[#9b9993]">Cricket commentary on PRs</span>
        <span className="relative inline-flex h-6 w-10 shrink-0 items-center">
          <input
            type="checkbox"
            checked={cricketOn}
            onChange={toggleCricket}
            className="peer sr-only"
          />
          <span
            className="h-6 w-10 rounded-full bg-white/10 transition peer-checked:bg-[#ea580c]/80"
            aria-hidden
          />
          <span
            className="absolute left-0.5 h-5 w-5 rounded-full bg-[#f5f4f0] transition peer-checked:translate-x-4"
            aria-hidden
          />
        </span>
      </label>
    </div>
  );
}
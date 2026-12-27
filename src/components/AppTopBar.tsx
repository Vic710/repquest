"use client";

import { SlidersIcon } from "@/components/Icons";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";

const TOOLS_BUTTON_CLASS =
  "rq-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[#C8F135]/50";
import type { LanguageCode } from "@/lib/types";

export function AppTopBar({
  language,
  onLanguageChange,
  onOpenSarvamLab,
}: {
  language: LanguageCode;
  onLanguageChange: (code: LanguageCode) => void;
  onOpenSarvamLab?: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#0A0C10]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#C8F135] text-xs font-black text-[#0A0C10]">
            RQ
          </div>
          <div className="min-w-0">
            <p className="truncate font-[family-name:var(--font-bebas)] text-xl leading-none tracking-wide text-[#F4F6F8]">
              RepQuest
            </p>
            <p className="hidden text-xs text-[#94A0B4] md:block">Calisthenics training</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onOpenSarvamLab ? (
            <button type="button" onClick={onOpenSarvamLab} className={TOOLS_BUTTON_CLASS}>
              <SlidersIcon size={14} />
              Tools
            </button>
          ) : null}
          <select
            aria-label="Language"
            value={language}
            onChange={(event) => {
              const next = event.target.value;
              if (isLanguageCode(next)) onLanguageChange(next);
            }}
            className="min-h-[44px] max-w-[5.5rem] rounded-lg border border-white/10 bg-[#12151C] px-2 text-xs font-semibold text-[#F4F6F8] outline-none focus:border-[#C8F135]/60 focus-visible:ring-2 focus-visible:ring-[#C8F135]/40 md:max-w-none md:px-3 md:text-sm"
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.nativeLabel}
              </option>
            ))}
          </select>
        </div>
      </div>
    </header>
  );
}
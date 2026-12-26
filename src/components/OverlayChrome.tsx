"use client";

import { type ReactNode } from "react";

export function OverlayBackdrop({
  onClose,
  label = "Close",
}: {
  onClose: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    />
  );
}

export function OverlayBackButton({
  onClose,
  label = "Back",
}: {
  onClose: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClose}
      className="rq-overlay-back flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] text-sm font-semibold text-[#F4F6F8]"
    >
      ←
    </button>
  );
}

export function OverlayCloseButton({
  onClose,
  label = "Close",
}: {
  onClose: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClose}
      className="rq-overlay-back flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] text-[#c5d0e0]"
    >
      ×
    </button>
  );
}

export function OverlayStickyHeader({
  title,
  subtitle,
  onBack,
  onClose,
  trailing,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  onBack?: () => void;
  onClose?: () => void;
  trailing?: ReactNode;
}) {
  const dismiss = onBack ?? onClose;
  return (
    <div className="sticky top-0 z-10 flex shrink-0 items-start gap-2 border-b border-white/[0.08] bg-[#0A0B0E]/95 px-3 py-3 backdrop-blur-md">
      {dismiss ? <OverlayBackButton onClose={dismiss} /> : null}
      <div className="min-w-0 flex-1">
        {subtitle ? (
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8F135]">{subtitle}</p>
        ) : null}
        <div className="text-base font-semibold leading-snug text-[#F4F6F8]">{title}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        {onClose && onBack ? <OverlayCloseButton onClose={onClose} /> : null}
      </div>
    </div>
  );
}
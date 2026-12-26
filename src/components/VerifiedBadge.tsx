export function VerifiedShieldIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d="M8 1.2 2.5 3.4v4.1c0 3.1 2.3 5.9 5.5 6.8 3.2-.9 5.5-3.7 5.5-6.8V3.4L8 1.2Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M5.5 8.2 7.1 9.8 10.8 6.2"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function VerifiedSetPill({
  formScore,
  compact,
}: {
  formScore?: number | null;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-[#C8F135]/35 bg-[#C8F135]/10 font-semibold text-[#C8F135] ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <VerifiedShieldIcon className={compact ? "h-3 w-3" : "h-3.5 w-3.5"} />
      Verified
      {formScore != null ? (
        <span className="tabular-nums text-[#e8f7b8]">{formScore}%</span>
      ) : null}
    </span>
  );
}
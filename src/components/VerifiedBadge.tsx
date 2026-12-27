import { ShieldIcon } from "@/components/Icons";

export function VerifiedSetPill({
  formScore,
  compact,
}: {
  formScore?: number | null;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border border-[#ea580c]/35 bg-[#ea580c]/10 font-semibold text-[#ea580c] ${
        compact ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <ShieldIcon size={compact ? 12 : 14} className="shrink-0" />
      Verified
      {formScore != null ? (
        <span className="tabular-nums text-[#e8f7b8]">{formScore}%</span>
      ) : null}
    </span>
  );
}
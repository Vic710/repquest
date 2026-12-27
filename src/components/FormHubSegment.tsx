"use client";

export type FormHubMode = "guide" | "live";

export function FormHubSegment({
  mode,
  onChange,
}: {
  mode: FormHubMode;
  onChange: (mode: FormHubMode) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Form hub"
      className="mb-3 flex flex-col gap-2 rounded-2xl border border-white/[0.08] bg-[#0A0B0E]/80 p-1.5 sm:flex-row"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "guide"}
        onClick={() => onChange("guide")}
        className={`min-h-[44px] flex-1 rounded-xl px-3 py-2 text-xs font-semibold leading-snug sm:text-sm ${
          mode === "guide"
            ? "bg-[#C8F135] text-[#0A0C10]"
            : "text-[#94A0B4] hover:bg-white/5"
        }`}
      >
        Form Guide (Video + 3D)
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "live"}
        onClick={() => onChange("live")}
        className={`min-h-[44px] flex-1 rounded-xl px-3 py-2 text-xs font-semibold leading-snug sm:text-sm ${
          mode === "live"
            ? "bg-[#C8F135] text-[#0A0C10]"
            : "text-[#94A0B4] hover:bg-white/5"
        }`}
      >
        Live Pose Check
      </button>
    </div>
  );
}
"use client";

export function CoachThinkingIndicator({ label = "Coach is thinking…" }: { label?: string }) {
  return (
    <p
      className="flex items-center gap-2 text-sm text-[#9b9993]"
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#ea580c]/40 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-[#ea580c]" />
      </span>
      {label}
    </p>
  );
}
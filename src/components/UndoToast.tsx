"use client";

import { useEffect } from "react";

export interface UndoToastState {
  logId: string;
  message: string;
}

export function UndoToast({
  toast,
  onUndo,
  onDismiss,
}: {
  toast: UndoToastState | null;
  onUndo: (logId: string) => void;
  onDismiss: () => void;
}) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div className="fixed inset-x-3 bottom-[calc(6.75rem+env(safe-area-inset-bottom,0px))] z-[54] flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-xl border border-white/10 bg-[var(--surface-1)] px-3 py-2 text-sm shadow-xl md:bottom-5 md:left-5 md:right-auto md:inset-x-auto">
      <p className="min-w-0 flex-1 truncate text-[#c5d0e0]">{toast.message}</p>
      <button
        type="button"
        onClick={() => onUndo(toast.logId)}
        className="min-h-[40px] shrink-0 rounded-full bg-[#C8F135] px-3 py-1 text-xs font-bold text-[#0A0C10] focus-visible:ring-2 focus-visible:ring-[#C8F135]/60"
      >
        Undo
      </button>
    </div>
  );
}

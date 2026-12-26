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
    <div className="fixed bottom-20 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-2xl border border-white/10 bg-[#121722] px-4 py-3 text-sm shadow-2xl md:bottom-5">
      <p>{toast.message}</p>
      <button
        type="button"
        onClick={() => onUndo(toast.logId)}
        className="min-h-[40px] rounded-full bg-[#b8ff2c] px-3 py-1 text-xs font-bold text-[#090c12] focus-visible:ring-2 focus-visible:ring-emerald-400"
      >
        Undo
      </button>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";

export function OfflineIndicator() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <span className="rounded-full border border-white/15 bg-[#090b10]/95 px-4 py-2 text-xs font-medium text-[#94A0B4] shadow-lg backdrop-blur-sm">
        Offline — logs sync when you&apos;re back online
      </span>
    </div>
  );
}
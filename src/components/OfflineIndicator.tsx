"use client";

import { useEffect, useState } from "react";
import {
  flushOfflineLogQueue,
  getOfflineQueueCount,
  installOfflineLogFlushOnOnline,
  subscribeOfflineQueue,
} from "@/lib/offlineQueue";

export function OfflineIndicator() {
  const [offline, setOffline] = useState(false);
  const [queued, setQueued] = useState(0);
  const [syncedMessage, setSyncedMessage] = useState<string | null>(null);

  useEffect(() => {
    installOfflineLogFlushOnOnline();
    const unsubscribe = subscribeOfflineQueue(setQueued);

    const syncOnline = () => {
      setOffline(!navigator.onLine);
      if (navigator.onLine) {
        void flushOfflineLogQueue().then((count) => {
          if (count > 0) {
            setSyncedMessage(`Synced ${count} queued set${count === 1 ? "" : "s"}`);
            window.setTimeout(() => setSyncedMessage(null), 3500);
          }
        });
      }
    };

    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      unsubscribe();
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  if (syncedMessage) {
    return (
      <div
        className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2"
        role="status"
        aria-live="polite"
      >
        <span className="rounded-full border border-[#C8F135]/40 bg-[#090b10]/95 px-4 py-2 text-xs font-medium text-[#C8F135] shadow-lg backdrop-blur-sm">
          {syncedMessage}
        </span>
      </div>
    );
  }

  if (!offline && queued === 0) {
    return null;
  }

  const label = offline
    ? queued > 0
      ? `Offline · ${queued} set${queued === 1 ? "" : "s"} queued to sync`
      : "Offline — logs sync when you're back online"
    : `${queued} set${queued === 1 ? "" : "s"} queued to sync`;

  return (
    <div
      className="pointer-events-none fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2"
      role="status"
      aria-live="polite"
    >
      <span className="rounded-full border border-white/15 bg-[#090b10]/95 px-4 py-2 text-xs font-medium text-[#94A0B4] shadow-lg backdrop-blur-sm">
        {label}
      </span>
    </div>
  );
}
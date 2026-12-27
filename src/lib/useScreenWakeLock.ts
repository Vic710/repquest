"use client";

import { useEffect, useRef } from "react";

export function useScreenWakeLock(active: boolean): void {
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !navigator.wakeLock?.request) {
      return;
    }

    let cancelled = false;

    async function acquire() {
      try {
        if (wakeLockRef.current) return;
        wakeLockRef.current = await navigator.wakeLock.request("screen");
        wakeLockRef.current.addEventListener("release", () => {
          wakeLockRef.current = null;
        });
      } catch {
        /* unsupported or denied */
      }
    }

    void acquire();

    function onVisibilityChange() {
      if (document.visibilityState === "visible" && active && !cancelled) {
        void acquire();
      }
    }

    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void wakeLockRef.current?.release();
      wakeLockRef.current = null;
    };
  }, [active]);
}
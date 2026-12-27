"use client";

import { useState } from "react";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  buildShareCardFromSnapshot,
  canvasToPngBlob,
  renderWorkoutShareCard,
  shareOrDownloadPng,
  type ShareCardModel,
} from "@/lib/shareCard";

export function ShareCardButton({
  snapshot,
  highlight,
  className = "",
}: {
  snapshot: AthleteSnapshot;
  highlight?: { title: string; detail: string };
  className?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function onShare() {
    if (busy || typeof document === "undefined") return;
    setBusy(true);
    try {
      const model: ShareCardModel = buildShareCardFromSnapshot(snapshot, highlight);
      const canvas = document.createElement("canvas");
      renderWorkoutShareCard(canvas, model);
      const blob = await canvasToPngBlob(canvas);
      await shareOrDownloadPng(blob);
    } catch {
      /* user dismissed share sheet */
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => void onShare()}
      className={`min-h-[48px] w-full rounded-full border border-[#ea580c]/50 bg-[#ea580c]/10 px-4 text-sm font-bold text-[#fdba74] disabled:opacity-50 ${className}`}
    >
      {busy ? "Building card…" : "Share Card"}
    </button>
  );
}
"use client";

import { useEffect, useState } from "react";
import { OverlayBackdrop } from "@/components/OverlayChrome";
import { buildCoachCallScript, coachDisplayName } from "@/lib/incomingCoachCall";
import { speakWithPreferredVoice } from "@/lib/ttsClient";
import type { LanguageCode } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";

export function IncomingCoachCall({
  open,
  persona,
  languageCode,
  streak,
  onDecline,
  onStartRecovery,
  onOpenExcuseVoice,
}: {
  open: boolean;
  persona: CoachPersona;
  languageCode: LanguageCode;
  streak: number;
  onDecline: () => void;
  onStartRecovery: () => void;
  onOpenExcuseVoice: () => void;
}) {
  const [caption, setCaption] = useState("");
  const [phase, setPhase] = useState<"ringing" | "connected">("ringing");

  useEffect(() => {
    if (!open) {
      setPhase("ringing");
      setCaption("");
      return;
    }
    setCaption(buildCoachCallScript(languageCode, streak));
  }, [open, languageCode, streak]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center md:items-center md:p-4">
      <OverlayBackdrop onClose={onDecline} label="Decline coach call" />
      <CoachCallPanel
        persona={persona}
        phase={phase}
        caption={caption}
        onDecline={onDecline}
        onAnswer={async () => {
          setPhase("connected");
          const script = buildCoachCallScript(languageCode, streak);
          setCaption(script);
          await speakWithPreferredVoice(script, languageCode);
        }}
        onStartRecovery={onStartRecovery}
        onOpenExcuseVoice={onOpenExcuseVoice}
      />
    </div>
  );
}

function CoachCallPanel({
  persona,
  phase,
  caption,
  onDecline,
  onAnswer,
  onStartRecovery,
  onOpenExcuseVoice,
}: {
  persona: CoachPersona;
  phase: "ringing" | "connected";
  caption: string;
  onDecline: () => void;
  onAnswer: () => void;
  onStartRecovery: () => void;
  onOpenExcuseVoice: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Incoming coach call"
      className="relative w-full max-w-sm rounded-t-3xl border border-white/[0.08] bg-[#191918] p-6 shadow-2xl md:rounded-2xl"
    >
      <p className="text-center text-[10px] font-semibold uppercase tracking-[0.24em] text-[#9b9993]">
        Incoming Coach Call
      </p>
      <p className="mt-2 text-center text-xl font-semibold text-[#f5f4f0]">
        {coachDisplayName(persona)}
      </p>
      {phase === "connected" && caption ? (
        <p className="mt-4 rounded-xl border border-white/[0.08] bg-[#111110] p-3 text-sm leading-relaxed text-[#9b9993]">
          {caption}
        </p>
      ) : (
        <p className="mt-4 text-center text-sm text-[#9b9993]">Accountability check-in</p>
      )}

      {phase === "ringing" ? (
        <div className="mt-8 flex items-center justify-center gap-8">
          <button
            type="button"
            onClick={onDecline}
            className="flex h-16 w-16 items-center justify-center rounded-full border border-white/15 bg-[#232321] text-sm font-semibold text-[#f5f4f0]"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => void onAnswer()}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-[#ea580c] text-sm font-bold text-white"
          >
            Answer
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onStartRecovery}
            className="rq-btn-primary min-h-[48px] w-full rounded-xl text-sm font-bold"
          >
            Start 5-min Recovery
          </button>
          <button
            type="button"
            onClick={onOpenExcuseVoice}
            className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#232321] text-sm font-semibold text-[#f5f4f0]"
          >
            Give my excuse (Voice)
          </button>
          <button
            type="button"
            onClick={onDecline}
            className="mt-1 text-sm text-[#9b9993] underline-offset-4 hover:underline"
          >
            End call
          </button>
        </div>
      )}
    </div>
  );
}
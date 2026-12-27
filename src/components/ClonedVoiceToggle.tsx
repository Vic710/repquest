"use client";

import { useEffect, useState } from "react";
import {
  getClonedVoicePrefs,
  setClonedVoiceEnabled,
  subscribeClonedVoicePrefs,
  type ClonedVoicePrefs,
} from "@/lib/clonedVoice";

export function ClonedVoiceToggle({
  onCloneClick,
  className = "",
}: {
  onCloneClick?: () => void;
  className?: string;
}) {
  const [prefs, setPrefs] = useState<ClonedVoicePrefs | null>(null);

  useEffect(() => {
    setPrefs(getClonedVoicePrefs());
    return subscribeClonedVoicePrefs(() => setPrefs(getClonedVoicePrefs()));
  }, []);

  if (!prefs) {
    return (
      <button
        type="button"
        onClick={onCloneClick}
        className={`min-h-[40px] rounded-full border border-white/[0.08] px-3 text-xs font-semibold text-[#9b9993] hover:border-[#ea580c]/40 hover:text-[#ea580c] ${className}`}
      >
        Clone my voice
      </button>
    );
  }

  const useClone = prefs.enabled;

  return (
    <div
      className={`inline-flex min-h-[40px] items-center rounded-full border border-white/[0.08] bg-[#111110] p-1 text-xs font-semibold ${className}`}
      role="group"
      aria-label="Coaching voice"
    >
      <button
        type="button"
        onClick={() => setClonedVoiceEnabled(false)}
        className={`rounded-full px-3 py-2 ${
          !useClone ? "bg-[#ea580c] text-white" : "text-[#9b9993]"
        }`}
      >
        Coach voice
      </button>
      <button
        type="button"
        onClick={() => setClonedVoiceEnabled(true)}
        className={`max-w-[160px] truncate rounded-full px-3 py-2 ${
          useClone ? "bg-[#ea580c] text-white" : "text-[#9b9993]"
        }`}
        title={prefs.voiceName}
      >
        My Voice ({prefs.voiceName})
      </button>
    </div>
  );
}
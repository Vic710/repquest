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
        className={`min-h-[40px] rounded-full border border-white/[0.08] px-3 text-xs font-semibold text-[#94A0B4] hover:border-[#C8F135]/40 hover:text-[#C8F135] ${className}`}
      >
        Clone my voice
      </button>
    );
  }

  const useClone = prefs.enabled;

  return (
    <div
      className={`inline-flex min-h-[40px] items-center rounded-full border border-white/[0.08] bg-[#0A0B0E] p-1 text-xs font-semibold ${className}`}
      role="group"
      aria-label="Coaching voice"
    >
      <button
        type="button"
        onClick={() => setClonedVoiceEnabled(false)}
        className={`rounded-full px-3 py-2 ${
          !useClone ? "bg-[#C8F135] text-[#0A0B0E]" : "text-[#94A0B4]"
        }`}
      >
        Coach voice
      </button>
      <button
        type="button"
        onClick={() => setClonedVoiceEnabled(true)}
        className={`max-w-[160px] truncate rounded-full px-3 py-2 ${
          useClone ? "bg-[#C8F135] text-[#0A0B0E]" : "text-[#94A0B4]"
        }`}
        title={prefs.voiceName}
      >
        My Voice ({prefs.voiceName})
      </button>
    </div>
  );
}
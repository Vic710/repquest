"use client";

import { useEffect, useState } from "react";
import { VolumeIcon } from "@/components/Icons";
import {
  COACH_VOICE_OPTIONS,
  readCoachVoiceId,
  writeCoachVoiceId,
  type CoachVoiceId,
} from "@/components/coachVoice";
import { playCoachVoiceCue } from "@/components/coachVoicePlayback";
import type { LanguageCode } from "@/lib/types";

const PREVIEW_LINE = "Nice set! Keep your shoulders packed and chest open.";

export function CoachVoicePicker({ languageCode }: { languageCode: LanguageCode }) {
  const [voice, setVoice] = useState<CoachVoiceId>(() => readCoachVoiceId());
  const [previewBusy, setPreviewBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setVoice(readCoachVoiceId());
  }, []);

  function onVoiceChange(next: CoachVoiceId) {
    setVoice(next);
    writeCoachVoiceId(next);
    setStatus(null);
  }

  async function preview() {
    setPreviewBusy(true);
    setStatus(null);
    const result = await playCoachVoiceCue(PREVIEW_LINE, languageCode);
    if (result.ok) {
      setStatus("Playing coach voice preview");
    } else if (result.reason === "blocked") {
      setStatus("Tap Preview to play voice cue");
    } else {
      setStatus("Voice unavailable — check Sarvam API key");
    }
    setPreviewBusy(false);
  }

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111110]/60 p-4">
      <p className="text-sm font-semibold text-[#f5f4f0]">Coach voice</p>
      <p className="mt-1 text-xs text-[#9b9993]">Natural coach voice for cues across the app.</p>
      <label htmlFor="coach-voice-select" className="mt-3 block text-xs text-[#9b9993]">
        Voice
      </label>
      <select
        id="coach-voice-select"
        value={voice}
        onChange={(event) => onVoiceChange(event.target.value as CoachVoiceId)}
        className="mt-1 min-h-[44px] w-full rounded-xl border border-white/10 bg-[#191918] px-3 text-sm text-[#f5f4f0]"
      >
        {COACH_VOICE_OPTIONS.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={previewBusy}
        onClick={() => void preview()}
        className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full border border-[#ea580c]/40 bg-[#ea580c]/10 px-4 text-sm font-semibold text-[#fdba74] disabled:opacity-50"
      >
        <VolumeIcon size={18} />
        Preview
      </button>
      {status ? (
        <p className="mt-2 text-xs text-[#9b9993]" aria-live="polite">
          {status}
        </p>
      ) : null}
    </section>
  );
}
"use client";

import { useState } from "react";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { LanguageCode } from "@/lib/types";
import {
  SORE_GROUP_LABELS,
  SORE_MUSCLE_GROUPS,
  buildRecoverySession,
  recoveryCoachPrompt,
  type SoreMuscleGroup,
} from "@/lib/recovery";
import type { CoachPersona } from "@/lib/userProfile";

async function playCoachAudio(text: string, languageCode: LanguageCode): Promise<void> {
  try {
    const tts = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: languageCode }),
    });
    if (!tts.ok) return;
    const data = (await tts.json()) as { audioBase64?: string };
    if (!data.audioBase64) return;
    const binary = atob(data.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    const audio = new Audio(url);
    await audio.play();
    URL.revokeObjectURL(url);
  } catch {
    /* offline */
  }
}

export function RecoveryModeCard({
  languageCode,
  coachPersona,
  busy,
  onStartSession,
  onQuickComplete,
  onAnnounce,
}: {
  languageCode: LanguageCode;
  coachPersona: CoachPersona;
  busy?: boolean;
  onStartSession: (session: ActiveWorkoutSession) => void;
  onQuickComplete: (group: SoreMuscleGroup) => Promise<void>;
  onAnnounce?: (message: string) => void;
}) {
  const [group, setGroup] = useState<SoreMuscleGroup>("upper_back");
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState(false);

  async function askCoach() {
    setAsking(true);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: recoveryCoachPrompt(group, languageCode),
          mode: "doubt",
          language_code: languageCode,
          coachPersona,
        }),
      });
      if (!response.ok) {
        onAnnounce?.("Coach is busy — try the curated flow.");
        return;
      }
      const data = (await response.json()) as {
        answer?: string;
        coachCue?: string;
        kind?: string;
      };
      const cue =
        data.coachCue ??
        data.answer ??
        "Breathe slow, move easy — mobility only, no heavy loading today.";
      onAnnounce?.(cue);
      await playCoachAudio(cue, languageCode);
    } finally {
      setAsking(false);
    }
  }

  return (
    <section className="rq-card w-full max-w-full overflow-x-hidden rounded-[28px] border border-violet-400/20 bg-[#0b1018] p-4">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-[48px] w-full items-center justify-between gap-2 text-left"
      >
        <span className="text-sm font-semibold text-[#e2e8f0]">
          Feeling sore? Switch to 5-Min Recovery
        </span>
        <span className="text-xs text-[#93a0b5]">{open ? "▲" : "▼"}</span>
      </button>
      {open ? (
        <div className="mt-3 space-y-3 border-t border-white/10 pt-3">
          <label className="block text-xs text-[#93a0b5]">
            Sore area
            <select
              value={group}
              onChange={(event) => setGroup(event.target.value as SoreMuscleGroup)}
              className="mt-1 min-h-[48px] w-full rounded-xl border border-white/10 bg-[#121722] px-3 text-sm text-white"
            >
              {SORE_MUSCLE_GROUPS.map((key) => (
                <option key={key} value={key}>
                  {SORE_GROUP_LABELS[key]}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => onStartSession(buildRecoverySession(group, languageCode))}
            className="min-h-[48px] w-full rounded-2xl bg-[#b8ff2c] px-4 text-sm font-bold text-[#090c12] disabled:opacity-50"
          >
            Start 5-min recovery player
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void onQuickComplete(group).then(() =>
                onAnnounce?.("Recovery logged — +20 XP, streak protected."),
              )
            }
            className="min-h-[48px] w-full rounded-2xl border border-white/15 px-4 text-sm font-bold"
          >
            1-tap complete (+20 XP · saves streak)
          </button>
          <button
            type="button"
            disabled={asking}
            onClick={() => void askCoach()}
            className="min-h-[48px] w-full rounded-2xl border border-violet-400/40 px-4 text-sm font-bold text-violet-100 disabled:opacity-50"
          >
            {asking ? "Coach thinking…" : "Ask Coach for Recovery Plan"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
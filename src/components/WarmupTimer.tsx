"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";
import type { LanguageCode, TtsResponse } from "@/lib/types";
import {
  WARMUP_ROUTINES,
  getWarmupRoutine,
  nextMove,
  progressRatio,
  routineDurationSec,
  type WarmupRoutineId,
} from "@/lib/warmupRoutines";

const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

export function WarmupTimer({
  languageCode,
  embedded = false,
}: {
  languageCode?: LanguageCode;
  embedded?: boolean;
} = {}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [cueAudioUrl, setCueAudioUrl] = useState<string | null>(null);
  const [routineId, setRoutineId] = useState<WarmupRoutineId>("push-wrist");
  const [moveIndex, setMoveIndex] = useState(0);
  const [remainingSec, setRemainingSec] = useState(
    getWarmupRoutine("push-wrist").moves[0]?.durationSec ?? 40,
  );
  const [running, setRunning] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>(languageCode ?? "en-IN");
  const [voiceOn, setVoiceOn] = useState(false);
  const [status, setStatus] = useState("Pick a 3-minute warm-up and press Play.");
  const [error, setError] = useState<string | null>(null);
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);

  const routine = getWarmupRoutine(routineId);
  const move = routine.moves[moveIndex] ?? routine.moves[0];
  const upcoming = nextMove(routine, moveIndex);
  const elapsed = Math.max(0, (move?.durationSec ?? 0) - remainingSec);
  const ratio = progressRatio(elapsed, move?.durationSec ?? 1);
  const dashOffset = RING_CIRCUMFERENCE * (1 - ratio);

  useEffect(() => {
    if (languageCode) return;
    let cancelled = false;
    fetch("/api/state")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { profile?: { preferredLanguage?: string } } | null) => {
        if (cancelled || languageCode) return;
        const next = data?.profile?.preferredLanguage ?? "";
        if (isLanguageCode(next)) {
          setLanguage(next);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [languageCode]);

  useEffect(() => {
    if (languageCode) {
      setLanguage(languageCode);
    }
  }, [languageCode]);

  const speakCue = useCallback(
    async (text: string) => {
      setError(null);
      try {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text.slice(0, 400),
            language_code: language,
          }),
        });
        if (!response.ok) {
          throw new Error(await readError(response));
        }
        const data = (await response.json()) as TtsResponse;
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], { type: data.mimeType || "audio/wav" });
        const url = URL.createObjectURL(blob);
        setCueAudioUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return url;
        });
        const audio = audioRef.current;
        if (audio) {
          audio.src = url;
          try {
            await audio.play();
          } catch {
            setStatus("Cue ready. Tap play on the audio control if autoplay is blocked.");
          }
        }
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "Could not play Bulbul cue";
        setError(message);
      }
    },
    [language],
  );

  const advanceMove = useCallback(() => {
    if (moveIndex >= routine.moves.length - 1) {
      setRunning(false);
      setRemainingSec(0);
      setStatus(`${routine.title} complete. You are ready to train.`);
      return;
    }
    const nextIndex = moveIndex + 1;
    const next = routine.moves[nextIndex];
    setMoveIndex(nextIndex);
    setRemainingSec(next.durationSec);
    setStatus(`Next: ${next.name}`);
    if (voiceOn) {
      void speakCue(next.spokenCue);
    }
  }, [moveIndex, routine, speakCue, voiceOn]);

  useEffect(() => {
    if (!running) {
      return;
    }
    const timer = window.setInterval(() => {
      setRemainingSec((current) => {
        if (current > 1) {
          return current - 1;
        }
        if (current === 1) {
          window.setTimeout(() => advanceMove(), 0);
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [advanceMove, running]);

  function selectRoutine(id: WarmupRoutineId) {
    const next = getWarmupRoutine(id);
    setRoutineId(id);
    setMoveIndex(0);
    setRemainingSec(next.moves[0]?.durationSec ?? 40);
    setRunning(false);
    setStatus(`${next.title} · ${routineDurationSec(next)} seconds`);
    setError(null);
  }

  function resetTimer() {
    setMoveIndex(0);
    setRemainingSec(routine.moves[0]?.durationSec ?? 40);
    setRunning(false);
    setStatus("Warm-up reset.");
  }

  function skipMove() {
    if (moveIndex >= routine.moves.length - 1) {
      setRunning(false);
      setRemainingSec(0);
      setStatus(`${routine.title} complete. You are ready to train.`);
      return;
    }
    const nextIndex = moveIndex + 1;
    const next = routine.moves[nextIndex];
    setMoveIndex(nextIndex);
    setRemainingSec(next.durationSec);
    setStatus(`Skipped to ${next.name}`);
    if (voiceOn) {
      void speakCue(next.spokenCue);
    }
  }

  const shell = embedded
    ? "w-full overflow-x-hidden text-[#f4f7fb]"
    : "rq-card w-full overflow-x-hidden rounded-[28px] p-4 text-[#f4f7fb]";

  return (
    <section className={shell}>
      {!embedded ? (
        <>
          <p className="text-xs uppercase tracking-[0.24em] text-[#C8F135]">3-minute warm-up</p>
          <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
            Joint mobility timer
          </h2>
          <p className="mt-2 text-sm text-[#94A0B4]">
            Prep wrists, shoulders, hips, and trunk before the first working set.
          </p>
        </>
      ) : null}

      <div className={embedded ? "grid gap-2" : "mt-3 grid gap-2"}>
        {WARMUP_ROUTINES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => selectRoutine(entry.id)}
            className={`min-h-[44px] rounded-2xl px-3 text-left text-sm font-semibold ${
              entry.id === routineId
                ? "bg-[#C8F135] text-[#0A0C10]"
                : "border border-white/10 bg-white/5"
            }`}
          >
            {entry.title}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col items-center">
        <svg viewBox="0 0 128 128" className="h-40 w-40" aria-hidden="true">
          <circle
            cx="64"
            cy="64"
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="10"
          />
          <circle
            cx="64"
            cy="64"
            r={RING_RADIUS}
            fill="none"
            stroke="#C8F135"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform="rotate(-90 64 64)"
            className={reducedMotion ? "" : "transition-[stroke-dashoffset] duration-500"}
          />
          <text
            x="64"
            y="70"
            textAnchor="middle"
            fill="#f4f7fb"
            fontSize="28"
            fontWeight="700"
          >
            {remainingSec}s
          </text>
        </svg>
        <p className="mt-2 text-lg font-semibold">{move?.name}</p>
        <p className="mt-1 text-center text-sm text-[#94A0B4]">{move?.cue}</p>
        <p className="mt-2 text-xs uppercase tracking-[0.18em] text-[#94A0B4]">
          {upcoming ? `Next · ${upcoming.name}` : "Last move"}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setRunning((value) => !value)}
          className="min-h-[44px] rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10]"
        >
          {running ? "Pause" : "Play"}
        </button>
        <button
          type="button"
          onClick={skipMove}
          className="min-h-[44px] rounded-full border border-white/15 px-4 text-sm font-bold"
        >
          Skip
        </button>
        <button
          type="button"
          onClick={resetTimer}
          className="min-h-[44px] rounded-full border border-white/15 px-4 text-sm font-bold"
        >
          Reset
        </button>
        <button
          type="button"
          onClick={() => {
            setVoiceOn((value) => !value);
            if (!voiceOn && move) {
              void speakCue(move.spokenCue);
            }
          }}
          className="min-h-[44px] rounded-full border border-[#C8F135]/40 px-4 text-sm font-bold text-[#C8F135]"
        >
          {voiceOn ? "Bulbul cues on" : "Speak cue"}
        </button>
      </div>

      <label className="mt-3 block text-sm text-[#94A0B4]" htmlFor="warmup-language">
        Voice language
      </label>
      <select
        id="warmup-language"
        value={language}
        onChange={(event) => {
          const next = event.target.value;
          if (isLanguageCode(next)) setLanguage(next);
        }}
        className="mt-1 min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
      >
        {LANGUAGES.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>

      {cueAudioUrl ? (
        <audio ref={audioRef} src={cueAudioUrl} className="mt-3 w-full" controls preload="none">
          Warm-up cue audio
        </audio>
      ) : null}
      <p className="mt-2 text-sm text-[#94A0B4]" aria-live="polite">
        {status}
      </p>
      {error ? (
        <p className="mt-2 rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          {error}
        </p>
      ) : null}
    </section>
  );
}

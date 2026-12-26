"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BarChartIcon, PlayIcon, StopIcon, WandIcon } from "@/components/Icons";
import type { SetLogRecord } from "@/lib/db";
import { isLanguageCode } from "@/lib/languages";
import type { CoachWeeklyBriefResult, LanguageCode } from "@/lib/types";
import {
  WEEKLY_PILLARS,
  buildDeterministicWeeklyBrief,
  buildWeeklyBriefCoachPrompt,
  computeWeeklyRecap,
  formatVolumeLabel,
  parseCoachBriefAnswer,
  pillarLabel,
  type WeeklyBrief,
  type WeeklyRecapLog,
} from "@/lib/weeklyRecap";
import type { SkillTrack } from "@/lib/types";

function toRecapLogs(logs: SetLogRecord[]): WeeklyRecapLog[] {
  return logs.map((log) => ({
    loggedAt: log.loggedAt,
    exerciseId: log.exerciseId,
    exerciseName: log.exerciseName,
    reps: log.reps,
    sets: log.sets,
    holdSeconds: log.holdSeconds,
    verified: log.verified,
    isNewPr: log.isNewPr,
  }));
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

async function playBase64Wav(audioBase64: string): Promise<boolean> {
  const binary = atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
  const audio = new Audio(url);
  try {
    await audio.play();
    await new Promise<void>((resolve) => {
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
    });
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function speakFallback(text: string, languageCode: string): void {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = languageCode;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function briefToSpeech(brief: WeeklyBrief): string {
  return `Win. ${brief.win} Balance. ${brief.balance} Next focus. ${brief.nextFocus}`;
}

export function WeeklyCoachBrief({
  logs,
  languageCode,
}: {
  logs: SetLogRecord[];
  languageCode: string;
}) {
  const language: LanguageCode = isLanguageCode(languageCode) ? languageCode : "en-IN";
  const recap = useMemo(() => computeWeeklyRecap(toRecapLogs(logs)), [logs]);
  const localBrief = useMemo(() => buildDeterministicWeeklyBrief(recap), [recap]);

  const [brief, setBrief] = useState<WeeklyBrief>(localBrief);
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachNote, setCoachNote] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setBrief(localBrief);
  }, [localBrief]);

  const volume = formatVolumeLabel(recap);

  async function runCoachDebrief() {
    setCoachBusy(true);
    setCoachNote(null);
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: buildWeeklyBriefCoachPrompt(recap, language),
          mode: "weekly_brief",
          language_code: language,
        }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as CoachWeeklyBriefResult;
      if (data.kind === "weekly_brief" && data.source === "fallback") {
        setBrief(localBrief);
        setCoachNote("Coach could not personalize — showing local recap");
        return;
      }
      if (data.kind === "weekly_brief" && data.weeklyBrief) {
        setBrief(data.weeklyBrief);
        setCoachNote("Personalized with Sarvam 105B");
        return;
      }
      const parsed = parseCoachBriefAnswer(data.answer);
      if (parsed) {
        setBrief(parsed);
        setCoachNote("Personalized with Sarvam 105B");
      } else {
        setBrief(localBrief);
        setCoachNote("Using local recap");
      }
    } catch (error) {
      setBrief(localBrief);
      const message = error instanceof Error ? error.message : null;
      setCoachNote(
        message && message.length > 0
          ? message
          : "Could not reach coach — showing local recap",
      );
    } finally {
      setCoachBusy(false);
    }
  }

  async function toggleListen() {
    if (playing) {
      audioRef.current?.pause();
      window.speechSynthesis?.cancel();
      setPlaying(false);
      return;
    }

    const text = briefToSpeech(brief);
    setPlaying(true);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, language_code: language }),
      });
      if (!response.ok) throw new Error("tts");
      const data = (await response.json()) as { audioBase64?: string };
      if (!data.audioBase64) throw new Error("no audio");
      const played = await playBase64Wav(data.audioBase64);
      if (!played) speakFallback(text, language);
    } catch {
      speakFallback(text, language);
    } finally {
      setPlaying(false);
    }
  }

  return (
    <article className="rq-card overflow-x-hidden rounded-[28px] border border-white/[0.08] bg-[#12151C] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">
            Weekly coach brief
          </p>
          <h2 className="font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#F4F6F8]">
            Last 7 days
          </h2>
        </div>
        <BarChartIcon size={22} className="shrink-0 text-[#C8F135]" aria-hidden />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <Metric label="Active days" value={`${recap.activeDays}/7`} />
        <Metric label="Sets" value={String(recap.totalSets)} />
        <Metric label="Volume" value={volume} />
        <Metric label="Verified" value={String(recap.verifiedSets)} />
      </dl>

      <PillarBalance
        counts={recap.pillarCounts}
        strongest={recap.strongestPillar}
        neglected={recap.neglectedPillar}
      />

      <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#c5d0e0]">
        <BriefLine title="Win" text={brief.win} />
        <BriefLine title="Balance" text={brief.balance} />
        <BriefLine title="Next focus" text={brief.nextFocus} />
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          disabled={coachBusy}
          onClick={() => void runCoachDebrief()}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10] disabled:opacity-50"
        >
          <WandIcon size={16} />
          {coachBusy ? "Coach thinking…" : "Coach debrief"}
        </button>
        <button
          type="button"
          onClick={() => void toggleListen()}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-white/[0.08] px-4 text-sm font-semibold text-[#F4F6F8]"
        >
          {playing ? <StopIcon size={16} /> : <PlayIcon size={16} />}
          {playing ? "Stop" : "Listen"}
        </button>
      </div>
      {coachNote ? (
        <p className="mt-2 pb-24 text-xs leading-snug text-[#94A0B4] md:pb-2">{coachNote}</p>
      ) : null}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0A0C10]/40 px-2.5 py-2">
      <dt className="text-[10px] uppercase tracking-wide text-[#94A0B4]">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold tabular-nums text-[#F4F6F8]">{value}</dd>
    </div>
  );
}

function PillarBalance({
  counts,
  strongest,
  neglected,
}: {
  counts: Record<SkillTrack, number>;
  strongest: SkillTrack | null;
  neglected: SkillTrack | null;
}) {
  const max = Math.max(1, ...WEEKLY_PILLARS.map((pillar) => counts[pillar]));
  return (
    <div className="mt-4">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#94A0B4]">
        Pillar balance
      </p>
      <div className="mt-2 grid grid-cols-5 gap-1.5">
        {WEEKLY_PILLARS.map((pillar) => {
          const value = counts[pillar];
          const isStrong = pillar === strongest && value > 0;
          const isNeglected = pillar === neglected;
          const widthPct = Math.round((value / max) * 100);
          return (
            <div
              key={pillar}
              className={`min-w-0 rounded-xl border px-1.5 py-2 ${
                isStrong
                  ? "border-[#C8F135]/40 bg-[#C8F135]/10"
                  : isNeglected
                    ? "border-amber-400/25 bg-amber-400/5"
                    : "border-white/[0.08] bg-white/[0.03]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#94A0B4]">
                {pillarLabel(pillar)}
              </p>
              <p className="text-sm font-semibold tabular-nums text-[#F4F6F8]">{value}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className={`h-full rounded-full ${isStrong ? "bg-[#C8F135]" : "bg-white/25"}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BriefLine({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#C8F135]">{title}</p>
      <p className="mt-1">{text}</p>
    </div>
  );
}
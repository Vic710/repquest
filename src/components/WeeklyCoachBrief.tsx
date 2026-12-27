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
import { playCoachVoiceCue } from "@/components/coachVoicePlayback";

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
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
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
        setCoachNote("Personalized with AI coach");
        return;
      }
      const parsed = parseCoachBriefAnswer(data.answer);
      if (parsed) {
        setBrief(parsed);
        setCoachNote("Personalized with AI coach");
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
      setPlaying(false);
      return;
    }

    const text = briefToSpeech(brief);
    setPlaying(true);
    setVoiceNote(null);
    const result = await playCoachVoiceCue(text, language);
    if (!result.ok) {
      setVoiceNote(
        result.reason === "blocked"
          ? "Tap speaker to play voice cue"
          : "Voice unavailable",
      );
    }
    setPlaying(false);
  }

  return (
    <article className="rq-card overflow-x-hidden rounded-2xl border border-white/[0.08] bg-[#191918] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#9b9993]">
            Weekly coach brief
          </p>
          <h2 className="font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#f5f4f0]">
            Last 7 days
          </h2>
        </div>
        <BarChartIcon size={22} className="shrink-0 text-[#ea580c]" aria-hidden />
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
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          <WandIcon size={16} />
          {coachBusy ? "Coach thinking…" : "Coach debrief"}
        </button>
        <button
          type="button"
          onClick={() => void toggleListen()}
          className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-full border border-white/[0.08] px-4 text-sm font-semibold text-[#f5f4f0]"
        >
          {playing ? <StopIcon size={16} /> : <PlayIcon size={16} />}
          {playing ? "Stop" : "Listen"}
        </button>
      </div>
      {voiceNote ? (
        <p className="mt-2 text-xs text-[#9b9993]" aria-live="polite">
          {voiceNote}
        </p>
      ) : null}
      {coachNote ? (
        <p className="mt-2 pb-24 text-xs leading-snug text-[#9b9993] md:pb-2">{coachNote}</p>
      ) : null}
    </article>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#111110]/40 px-2.5 py-2">
      <dt className="text-[10px] uppercase tracking-wide text-[#9b9993]">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold tabular-nums text-[#f5f4f0]">{value}</dd>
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
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">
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
                  ? "border-[#ea580c]/40 bg-[#ea580c]/10"
                  : isNeglected
                    ? "border-amber-400/25 bg-amber-400/5"
                    : "border-white/[0.08] bg-white/[0.03]"
              }`}
            >
              <p className="text-[10px] font-semibold uppercase text-[#9b9993]">
                {pillarLabel(pillar)}
              </p>
              <p className="text-sm font-semibold tabular-nums text-[#f5f4f0]">{value}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className={`h-full rounded-full ${isStrong ? "bg-[#ea580c]" : "bg-white/25"}`}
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
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#ea580c]">{title}</p>
      <p className="mt-1">{text}</p>
    </div>
  );
}
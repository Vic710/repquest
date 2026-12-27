"use client";

import { useState, type ReactNode } from "react";
import { TrophyIcon } from "@/components/Icons";
import { pluralUnit } from "@/lib/plural";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import type { SetLogRecord } from "@/lib/db";
import { ShareCardButton } from "@/components/ShareCardButton";
import { StrengthStandardsPanel } from "@/components/StrengthStandardsPanel";
import { VerifiedSetPill } from "@/components/VerifiedBadge";
import { WeeklyCoachBrief } from "@/components/WeeklyCoachBrief";
import {
  buildExercisePrBoard,
  formatExercisePrDetail,
  formatRecentWorkoutLogTime,
  sevenDayConsistencyVolume,
  type ExercisePrSummary,
  type ProgressLogSlice,
  type SevenDayBar,
} from "@/lib/progress";

function toSlice(log: SetLogRecord): ProgressLogSlice {
  return {
    loggedAt: log.loggedAt,
    exerciseName: log.exerciseName,
    reps: log.reps,
    sets: log.sets,
    holdSeconds: log.holdSeconds,
    verified: log.verified,
    formScore: log.formScore,
  };
}

function Disclosure({
  title,
  summary,
  defaultOpen,
  children,
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details
      open={defaultOpen}
      className="rq-card group overflow-hidden rounded-[28px] border border-white/[0.06] p-0"
    >
      <summary className="cursor-pointer list-none px-5 py-4 marker:content-none">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">
              {title}
            </p>
            {summary ? <p className="mt-0.5 text-xs text-[#94A0B4]">{summary}</p> : null}
          </div>
          <span className="text-xs text-[#C8F135] group-open:hidden">Show</span>
          <span className="hidden text-xs text-[#C8F135] group-open:inline">Hide</span>
        </div>
      </summary>
      <div className="border-t border-white/[0.06] px-5 pb-5 pt-2">{children}</div>
    </details>
  );
}

function SevenDayChart({ bars }: { bars: SevenDayBar[] }) {
  const max = Math.max(1, ...bars.map((bar) => bar.repVolume));
  return (
    <div className="mt-4 overflow-x-hidden">
      <svg
        viewBox="0 0 320 120"
        className="h-28 w-full max-w-full"
        role="img"
        aria-label="Seven day rep volume"
      >
        {bars.map((bar, index) => {
          const gap = 8;
          const barWidth = (320 - gap * (bars.length + 1)) / bars.length;
          const x = gap + index * (barWidth + gap);
          const height = bar.repVolume === 0 ? 4 : 12 + (bar.repVolume / max) * 72;
          const y = 88 - height;
          return (
            <g key={bar.date}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={height}
                rx={4}
                fill={bar.active ? "#C8F135" : "rgba(255,255,255,0.12)"}
              />
              <text
                x={x + barWidth / 2}
                y={104}
                textAnchor="middle"
                fill="#94A0B4"
                fontSize="9"
              >
                {bar.label}
              </text>
              {bar.repVolume > 0 ? (
                <text
                  x={x + barWidth / 2}
                  y={y - 4}
                  textAnchor="middle"
                  fill="#e2e8f0"
                  fontSize="8"
                >
                  {bar.repVolume}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <p className="mt-1 text-xs text-[#94A0B4]">
        {(() => {
          const activeDays = bars.filter((b) => b.active).length;
          return `${activeDays} active ${pluralUnit(activeDays, "day")}`;
        })()}{" "}
        · {bars.reduce((sum, bar) => sum + bar.repVolume, 0)} reps logged
      </p>
    </div>
  );
}

function PrCard({ record }: { record: ExercisePrSummary }) {
  const headline =
    record.bestHoldSeconds > 0
      ? `${record.bestHoldSeconds}s hold PR`
      : `${record.bestSetReps} rep PR`;
  return (
    <li className="rounded-2xl border border-white/10 bg-white/5 p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold leading-snug">{record.exerciseName}</p>
        <TrophyIcon size={18} className="shrink-0 text-[#C8F135]" aria-hidden />
      </div>
      <p className="mt-1 text-xs text-[#C8F135]">{headline}</p>
      <p className="mt-2 text-xs text-[#94A0B4]">{formatExercisePrDetail(record)}</p>
    </li>
  );
}

function HistoryRow({
  log,
  onUndo,
  onEdit,
  busy,
}: {
  log: SetLogRecord;
  onUndo: (id: string) => void;
  onEdit?: (id: string, values: { reps: number; holdSeconds: number | null; rpe: number | null }) => void;
  busy: string | null;
}) {
  const [editing, setEditing] = useState(false);
  const [reps, setReps] = useState(log.reps);
  const [holdSeconds, setHoldSeconds] = useState(log.holdSeconds ?? 0);
  const [rpe, setRpe] = useState(log.rpe ?? 7);

  const detail = log.holdSeconds ? `${log.holdSeconds}s hold` : `${log.reps} reps × ${log.sets}`;

  if (editing && onEdit) {
    return (
      <li className="rounded-2xl bg-white/5 px-3 py-3 text-sm">
        <p className="font-medium">{log.exerciseName}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {log.holdSeconds != null ? (
            <label className="text-xs text-[#94A0B4]">
              Hold (s)
              <input
                type="number"
                min={0}
                max={3600}
                value={holdSeconds}
                onChange={(event) => setHoldSeconds(Number(event.target.value))}
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#0A0C10] px-2 py-2 text-[#F4F6F8]"
              />
            </label>
          ) : (
            <label className="text-xs text-[#94A0B4]">
              Reps
              <input
                type="number"
                min={1}
                max={500}
                value={reps}
                onChange={(event) => setReps(Number(event.target.value))}
                className="mt-1 w-full rounded-xl border border-white/15 bg-[#0A0C10] px-2 py-2 text-[#F4F6F8]"
              />
            </label>
          )}
          <label className="text-xs text-[#94A0B4]">
            RPE
            <input
              type="number"
              min={1}
              max={10}
              value={rpe}
              onChange={(event) => setRpe(Number(event.target.value))}
              className="mt-1 w-full rounded-xl border border-white/15 bg-[#0A0C10] px-2 py-2 text-[#F4F6F8]"
            />
          </label>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="min-h-[44px] flex-1 rounded-full border border-white/15 text-xs font-semibold"
            onClick={() => setEditing(false)}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy === log.id}
            className="min-h-[44px] flex-1 rounded-full bg-[#C8F135] text-xs font-bold text-[#0A0C10] disabled:opacity-50"
            onClick={() => {
              onEdit(log.id, {
                reps: log.holdSeconds != null ? 0 : reps,
                holdSeconds: log.holdSeconds != null ? holdSeconds : null,
                rpe,
              });
              setEditing(false);
            }}
          >
            {busy === log.id ? "Saving…" : "Save"}
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2.5 text-sm">
      <div className="min-w-0 flex-1">
        <span className="font-medium">{log.exerciseName}</span>
        <span className="mt-0.5 block text-xs text-[#94A0B4]">
          {detail} · {formatRecentWorkoutLogTime(log.loggedAt)}
        </span>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {log.verified ? <VerifiedSetPill formScore={log.formScore} compact /> : null}
        {log.isNewPr ? (
          <span className="rounded-full bg-[#C8F135] px-2 py-0.5 text-xs font-bold text-[#0A0C10]">
            PR
          </span>
        ) : null}
        {onEdit ? (
          <button
            type="button"
            disabled={busy === log.id}
            onClick={() => setEditing(true)}
            className="min-h-[44px] min-w-[56px] rounded-full border border-white/15 px-3 text-xs font-semibold text-[#e2e8f0] disabled:opacity-50"
            aria-label={`Edit ${log.exerciseName} set`}
          >
            Edit
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy === log.id}
          onClick={() => onUndo(log.id)}
          className="min-h-[44px] min-w-[72px] rounded-full border border-white/15 px-3 text-xs font-semibold text-[#e2e8f0] disabled:opacity-50"
          aria-label={`Undo ${log.exerciseName} set`}
        >
          {busy === log.id ? "…" : "Undo"}
        </button>
      </div>
    </li>
  );
}

export function ProgressAnalytics({
  snapshot,
  onDeleteLog,
  onLogPatched,
}: {
  snapshot: AthleteSnapshot;
  onDeleteLog?: (logId: string) => void | Promise<void>;
  onLogPatched?: (state: AthleteSnapshot) => void;
}) {
  const logs = snapshot.progressLogs ?? snapshot.recentLogs;
  const slices = logs.map(toSlice);
  const weekBars = sevenDayConsistencyVolume(slices);
  const prBoard = buildExercisePrBoard(slices);
  const history = snapshot.recentLogs.slice(0, 10);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleUndo(id: string) {
    if (!onDeleteLog) return;
    setBusyId(id);
    try {
      await onDeleteLog(id);
    } finally {
      setBusyId(null);
    }
  }

  async function handleEdit(
    id: string,
    values: { reps: number; holdSeconds: number | null; rpe: number | null },
  ) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/logs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!response.ok) return;
      const body = (await response.json()) as { state: AthleteSnapshot };
      onLogPatched?.(body.state);
    } finally {
      setBusyId(null);
    }
  }

  const weekSummary = `${weekBars.filter((b) => b.active).length} active days`;

  return (
    <section className="space-y-3" aria-labelledby="progress-prs-heading">
      <WeeklyCoachBrief logs={logs} languageCode={snapshot.profile.preferredLanguage} />

      <Disclosure title="Last 7 days" summary={weekSummary} defaultOpen>
        <h2
          id="progress-prs-heading"
          className="font-[family-name:var(--font-bebas)] text-3xl leading-none"
        >
          Volume trend
        </h2>
        <SevenDayChart bars={weekBars} />
      </Disclosure>

      <Disclosure
        title="Personal records"
        summary={prBoard.length ? `${prBoard.length} exercises tracked` : "Log sets to unlock PRs"}
        defaultOpen
      >
        <ul className="mt-1 grid gap-2 sm:grid-cols-2">
          {prBoard.length === 0 ? (
            <li className="text-sm text-[#94A0B4]">Log a set to unlock your PR board.</li>
          ) : (
            prBoard.slice(0, 8).map((record) => <PrCard key={record.exerciseName} record={record} />)
          )}
        </ul>
      </Disclosure>

      <Disclosure title="Recent workouts" summary={`${history.length} latest sets`} defaultOpen>
        <ul className="mt-1 space-y-2">
          {history.length === 0 ? (
            <li className="text-sm text-[#94A0B4]">No sets logged yet.</li>
          ) : (
            history.map((log) => (
              <HistoryRow
                key={log.id}
                log={log}
                busy={busyId}
                onUndo={(id) => void handleUndo(id)}
                onEdit={(id, values) => void handleEdit(id, values)}
              />
            ))
          )}
        </ul>
      </Disclosure>

      <Disclosure title="Share & strength standards" summary="PR card export and benchmark bars">
        <div className="space-y-4">
          <ShareCardButton snapshot={snapshot} className="w-full sm:max-w-xs" />
          <StrengthStandardsPanel prBoard={prBoard} />
        </div>
      </Disclosure>
    </section>
  );
}
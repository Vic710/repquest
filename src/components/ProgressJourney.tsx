"use client";

import { useState } from "react";
import { HabitSettingsCard } from "@/components/HabitSettingsCard";
import { WeeklyCoachAndFlex } from "@/components/WeeklyCoachAndFlex";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  downloadTextFile,
  workoutLogsToCsv,
  workoutSnapshotToJson,
} from "@/lib/exportData";
import { isLanguageCode } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

export function ProgressJourney({
  snapshot,
  language,
  onDeleteLog,
}: {
  snapshot: AthleteSnapshot | null;
  language?: LanguageCode;
  onDeleteLog?: (logId: string) => void;
}) {
  const [exportStatus, setExportStatus] = useState("");

  if (!snapshot) {
    return (
      <section className="rq-card rounded-[28px] p-5">
        <p className="text-sm text-[#93a0b5]">Loading your training journey…</p>
      </section>
    );
  }

  const hydrated = snapshot;
  const coachLanguage: LanguageCode = isLanguageCode(language ?? "")
    ? (language as LanguageCode)
    : hydrated.player.language;

  async function latestSnapshot(): Promise<AthleteSnapshot> {
    try {
      const response = await fetch("/api/state");
      if (!response.ok) {
        return hydrated;
      }
      return (await response.json()) as AthleteSnapshot;
    } catch {
      return hydrated;
    }
  }

  async function exportCsv() {
    const latest = await latestSnapshot();
    downloadTextFile(
      "repquest-workout-history.csv",
      workoutLogsToCsv(latest),
      "text/csv;charset=utf-8",
    );
    setExportStatus("Workout history exported as CSV.");
  }

  async function exportJson() {
    const latest = await latestSnapshot();
    downloadTextFile(
      "repquest-athlete-snapshot.json",
      workoutSnapshotToJson(latest),
      "application/json;charset=utf-8",
    );
    setExportStatus("Profile snapshot exported as JSON.");
  }

  const todaySetCount = snapshot.todaySets.reduce((sum, log) => sum + log.sets, 0);
  const maxSets = Math.max(1, ...snapshot.heatmap.map((day) => day.sets));
  const xpPoints = snapshot.heatmap.map((day) => day.xp);
  const formPoints = [...snapshot.formHistory].reverse().map((entry) => entry.formScore);

  return (
    <section className="space-y-4">
      <div className="rq-card rounded-[28px] p-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Progress & Journey</p>
            <h2 className="font-[family-name:var(--font-bebas)] text-4xl">30-day consistency</h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-[#b8ff2c] px-3 py-1 font-bold text-[#090c12]">
              Streak {snapshot.profile.currentStreak}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1">
              Longest {snapshot.profile.longestStreak}
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1">
              Freezes {snapshot.profile.streakFreezes}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-10 gap-1 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
          {snapshot.heatmap.map((day) => {
            const intensity = day.sets === 0 ? 0.08 : 0.25 + (day.sets / maxSets) * 0.75;
            return (
              <div
                key={day.date}
                title={`${day.date}: ${day.sets} sets · ${day.xp} XP`}
                className="aspect-square rounded-md"
                style={{ background: `rgba(184, 255, 44, ${intensity})` }}
              />
            );
          })}
        </div>
      </div>

      <article className="rq-card rounded-[28px] p-5">
        <p className="text-xs uppercase tracking-[0.2em] text-[#b8ff2c]">Your data</p>
        <h3 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-none">
          1-tap export
        </h3>
        <p className="mt-2 text-sm text-[#93a0b5]">
          Download the full workout log as CSV, or the profile snapshot as JSON.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void exportCsv()}
            className="min-h-[44px] rounded-full bg-[#b8ff2c] px-4 text-sm font-bold text-[#090c12] focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => void exportJson()}
            className="min-h-[44px] rounded-full border border-white/15 px-4 text-sm font-bold focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            Export JSON
          </button>
        </div>
        {exportStatus ? (
          <p className="mt-2 text-sm text-[#93a0b5]" aria-live="polite">
            {exportStatus}
          </p>
        ) : null}
      </article>

      <HabitSettingsCard
        streak={snapshot.profile.currentStreak}
        todaySets={todaySetCount}
        freezeCount={snapshot.profile.streakFreezes}
        goal={snapshot.profile.goal}
      />

      <WeeklyCoachAndFlex
        key={coachLanguage}
        languageCode={coachLanguage}
        embedded
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <article className="rq-card rounded-[28px] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#b8ff2c]">PR leaderboard</p>
          <ul className="mt-3 space-y-2 text-sm">
            {snapshot.personalRecords.length === 0 ? (
              <li className="text-[#93a0b5]">Log a set to start the PR board.</li>
            ) : (
              snapshot.personalRecords.slice(0, 6).map((record) => (
                <li key={record.exerciseName} className="flex justify-between gap-3">
                  <span>{record.exerciseName}</span>
                  <span className="text-[#b8ff2c]">
                    {record.bestHoldSeconds > 0
                      ? `${record.bestHoldSeconds}s`
                      : `${record.bestReps} reps`}
                  </span>
                </li>
              ))
            )}
          </ul>
          <Sparkline label="Daily XP" values={xpPoints} />
          <Sparkline label="Form score" values={formPoints} />
        </article>

        <article className="rq-card rounded-[28px] p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-[#b8ff2c]">Journey stats</p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
            <Stat label="Sessions" value={snapshot.journey.totalSessions} />
            <Stat label="Voice logs" value={snapshot.journey.voiceLogs} />
            <Stat label="Form checks" value={snapshot.journey.formChecks} />
            <Stat label="Doubts solved" value={snapshot.journey.doubtsSolved} />
          </div>
          <p className="mt-3 text-xs text-[#93a0b5]">
            Languages · {snapshot.journey.languagesUsed.join(", ") || snapshot.profile.preferredLanguage}
          </p>
        </article>
      </div>

      <article className="rq-card rounded-[28px] p-5">
        <p className="text-xs uppercase tracking-[0.2em] text-[#b8ff2c]">History feed</p>
        <ul className="mt-3 space-y-2">
          {snapshot.recentLogs.length === 0 && snapshot.formHistory.length === 0 ? (
            <li className="text-sm text-[#93a0b5]">No sets or form checks yet.</li>
          ) : null}
          {snapshot.recentLogs.map((log) => (
            <li key={log.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2 text-sm">
              <span>
                {log.exerciseName} · {log.holdSeconds ? `${log.holdSeconds}s` : `${log.reps} reps`} · +{log.xpEarned} XP
              </span>
              <span className="flex items-center gap-2 text-xs">
                {log.isNewPr ? (
                  <span className="rounded-full bg-[#b8ff2c] px-2 py-0.5 font-bold text-[#090c12]">PR</span>
                ) : null}
                <span className="rounded-full bg-white/10 px-2 py-0.5">{log.source}</span>
                <span className="text-[#93a0b5]">{log.loggedAt.slice(0, 16).replace("T", " ")}</span>
                {onDeleteLog ? (
                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    className="min-h-[40px] rounded-full border border-white/10 px-2 py-1 text-xs text-[#93a0b5] focus-visible:ring-2 focus-visible:ring-emerald-400"
                    aria-label={`Delete ${log.exerciseName} set`}
                  >
                    Delete
                  </button>
                ) : null}
              </span>
            </li>
          ))}
          {snapshot.formHistory.slice(0, 6).map((check) => (
            <li key={check.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2 text-sm">
              <span>
                Form check · {check.exerciseName} · {check.formScore}
              </span>
              <span className="text-xs text-[#93a0b5]">
                {check.createdAt.slice(0, 16).replace("T", " ")}
              </span>
            </li>
          ))}
        </ul>
      </article>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-3">
      <p className="text-xs text-[#93a0b5]">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Sparkline({ label, values }: { label: string; values: number[] }) {
  const width = 280;
  const height = 56;
  const max = Math.max(1, ...values);
  const points = values
    .map((value, index) => {
      const x = values.length <= 1 ? 0 : (index / (values.length - 1)) * width;
      const y = height - (value / max) * (height - 6) - 3;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="mt-4">
      <p className="mb-1 text-xs text-[#93a0b5]">{label}</p>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-full">
        <polyline fill="none" stroke="#b8ff2c" strokeWidth="2" points={points || "0,53"} />
      </svg>
    </div>
  );
}

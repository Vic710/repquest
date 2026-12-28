"use client";

import { useState, type ReactNode } from "react";
import { CommunityLeaderboard } from "@/components/CommunityLeaderboard";
import { CoachSettingsCard } from "@/components/CoachSettingsCard";
import { HabitSettingsCard } from "@/components/HabitSettingsCard";
import { AthleteProfileCard, ProgressAnalytics } from "@/components/ProgressAnalytics";
import { WeeklyCoachAndFlex } from "@/components/WeeklyCoachAndFlex";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  downloadTextFile,
  workoutLogsToCsv,
  workoutSnapshotToJson,
} from "@/lib/exportData";
import { isLanguageCode } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

function CoachSettingsSection({ onPreviewCoachCall }: { onPreviewCoachCall?: () => void }) {
  return (
    <div className="pt-2">
      <CoachSettingsCard onPreviewCoachCall={onPreviewCoachCall} />
    </div>
  );
}

function Collapse({
  title,
  summary,
  children,
  defaultOpen,
}: {
  title: string;
  summary: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="rq-card group overflow-hidden rounded-2xl border border-white/[0.06]"
    >
      <summary className="cursor-pointer list-none px-5 py-4 marker:content-none">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">{title}</p>
            <p className="mt-1 text-sm text-[#9b9993]">{summary}</p>
          </div>
          <span className="shrink-0 text-xs text-[#ea580c] group-open:hidden">Open</span>
        </div>
      </summary>
      <div className="border-t border-white/[0.06] px-5 pb-5">{children}</div>
    </details>
  );
}

export function ProgressJourney({
  snapshot,
  language,
  onDeleteLog,
  onStartTodayWorkout,
  onEditSetup,
  onPreviewCoachCall,
}: {
  snapshot: AthleteSnapshot | null;
  language?: LanguageCode;
  onDeleteLog?: (logId: string) => void;
  onStartTodayWorkout?: () => void;
  onEditSetup?: () => void;
  onPreviewCoachCall?: () => void;
}) {
  const [exportStatus, setExportStatus] = useState("");
  const [patchedSnapshot, setPatchedSnapshot] = useState<AthleteSnapshot | null>(null);

  if (!snapshot) {
    return (
      <section className="rq-card rounded-2xl p-5">
        <p className="text-sm text-[#9b9993]">Loading your training journey…</p>
      </section>
    );
  }

  const hydrated = patchedSnapshot ?? snapshot;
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

  const todaySetCount = hydrated.todaySets.reduce((sum, log) => sum + log.sets, 0);
  const maxSets = Math.max(1, ...hydrated.heatmap.map((day) => day.sets));
  const xpPoints = hydrated.heatmap.map((day) => day.xp);
  const formPoints = [...hydrated.formHistory].reverse().map((entry) => entry.formScore);

  const hasLogs = hydrated.progressLogs.length > 0 || hydrated.todaySets.length > 0;

  return (
    <section className="space-y-5">
      <AthleteProfileCard snapshot={hydrated} onEditSetup={onEditSetup} />

      <article className="rq-card rounded-2xl p-5">
        <h3 className="font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#F8FAFC]">
          Activity & progress
        </h3>
        <p className="mt-1 text-sm text-[#9b9993]">
          Last 30 days · longest streak {hydrated.profile.longestStreak}d
        </p>
        <div className="mt-4 grid grid-cols-10 gap-1 sm:grid-cols-[repeat(15,minmax(0,1fr))]">
          {hydrated.heatmap.map((day) => {
            const intensity = day.sets === 0 ? 0.12 : 0.28 + (day.sets / maxSets) * 0.72;
            return (
              <div
                key={day.date}
                title={`${day.date}: ${day.sets} sets · ${day.xp} XP`}
                className={`aspect-square rounded-md ${day.sets === 0 ? "ring-1 ring-inset ring-white/10" : "rq-glow-streak"}`}
                style={{
                  background:
                    day.sets === 0
                      ? "rgba(255,255,255,0.06)"
                      : `rgba(255, 107, 44, ${intensity})`,
                }}
              />
            );
          })}
        </div>
      </article>

      {hasLogs ? (
        <ProgressAnalytics
          snapshot={hydrated}
          onDeleteLog={onDeleteLog}
          onLogPatched={(state) => setPatchedSnapshot(state)}
        />
      ) : (
        <section className="rq-card rounded-2xl border border-[#ea580c]/25 bg-[#ea580c]/10 p-5 text-center">
          <p className="text-sm font-semibold text-[#f5f4f0]">No training logged yet</p>
          <p className="mt-2 text-sm text-[#9b9993]">
            Log your first set from Home to unlock PRs, charts, and your weekly coach brief.
          </p>
          <button
            type="button"
            onClick={() => onStartTodayWorkout?.()}
            className="mt-4 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#ea580c] px-6 text-sm font-bold text-white"
          >
            Start today&apos;s workout
          </button>
        </section>
      )}

      <Collapse title="Coach settings" summary="Preview calls and optional PR audio" defaultOpen>
        <CoachSettingsSection onPreviewCoachCall={onPreviewCoachCall} />
      </Collapse>

      <Collapse
        title="Data & settings"
        summary="Export, calendar blocks, and training reminders"
      >
        <div className="space-y-4 pt-2">
          <div>
            <p className="text-sm font-semibold text-[#f5f4f0]">Export your data</p>
            <p className="mt-1 text-xs text-[#9b9993]">CSV workout log or JSON profile snapshot</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => void exportCsv()}
                className="min-h-[44px] rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-emerald-400"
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
              <p className="mt-2 text-sm text-[#9b9993]" aria-live="polite">
                {exportStatus}
              </p>
            ) : null}
          </div>
          <div className="border-t border-white/[0.06] pt-4">
            <p className="text-sm font-semibold text-[#f5f4f0]">Calendar & reminders</p>
            <p className="mt-1 text-xs text-[#9b9993]">Block time on your calendar and optional browser nudges</p>
            <div className="mt-3">
              <HabitSettingsCard
                streak={snapshot.profile.currentStreak}
                todaySets={todaySetCount}
                freezeCount={snapshot.profile.streakFreezes}
                goal={snapshot.profile.goal}
                hideComebackPrompt
              />
            </div>
          </div>
        </div>
      </Collapse>

      <article className="space-y-4">
        <h3 className="font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#F8FAFC]">
          Leaderboard
        </h3>
        <CommunityLeaderboard />
      </article>

      <Collapse title="Weekly flex & boss check-in" summary="Community challenges" defaultOpen={false}>
        <div className="pt-2">
          <WeeklyCoachAndFlex key={coachLanguage} languageCode={coachLanguage} embedded />
        </div>
      </Collapse>

      <Collapse title="Journey stats & form" summary="Sessions, languages, recent form checks">
        <div className="grid gap-4 pt-2 lg:grid-cols-2">
          <article className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">Training mix</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
              <Stat label="Sessions" value={snapshot.journey.totalSessions} />
              <Stat label="Voice logs" value={snapshot.journey.voiceLogs} />
              <Stat label="Form checks" value={snapshot.journey.formChecks} />
              <Stat label="Doubts solved" value={snapshot.journey.doubtsSolved} />
            </div>
            <p className="mt-3 text-xs text-[#9b9993]">
              Languages ·{" "}
              {snapshot.journey.languagesUsed.join(", ") || snapshot.profile.preferredLanguage}
            </p>
            <Sparkline label="Daily XP" values={xpPoints} />
            <Sparkline label="Form score" values={formPoints} />
          </article>

          {snapshot.formHistory.length > 0 ? (
            <article className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">Recent form checks</p>
              <ul className="mt-3 space-y-2">
                {snapshot.formHistory.slice(0, 6).map((check) => (
                  <li
                    key={check.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/5 px-3 py-2 text-sm"
                  >
                    <span>
                      {check.exerciseName} · score {check.formScore}
                    </span>
                    <span className="text-xs text-[#9b9993]">
                      {check.createdAt.slice(0, 16).replace("T", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            </article>
          ) : null}
        </div>
      </Collapse>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-3">
      <p className="text-xs text-[#9b9993]">{label}</p>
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
      <p className="mb-1 text-xs text-[#9b9993]">{label}</p>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-14 w-full">
        <polyline fill="none" stroke="#ea580c" strokeWidth="2" points={points || "0,53"} />
      </svg>
    </div>
  );
}
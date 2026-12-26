"use client";

import { useEffect, useState } from "react";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import {
  downloadIcsFile,
  generateHabitIcs,
  getComebackPrompt,
  isValidHabitTime,
} from "@/lib/reminders";

const GOAL_TITLES: Record<string, string> = {
  first_pullup: "first pull-up",
  muscle_up: "muscle-up",
  handstand: "handstand",
  daily_consistency: "daily consistency",
};

export function HabitSettingsCard({
  streak: streakProp,
  todaySets: todaySetsProp,
  freezeCount: freezeCountProp,
  goal,
  hideComebackPrompt,
}: {
  streak?: number;
  todaySets?: number;
  freezeCount?: number;
  goal?: string;
  hideComebackPrompt?: boolean;
} = {}) {
  const [timeHHMM, setTimeHHMM] = useState("18:00");
  const [durationMin, setDurationMin] = useState(30);
  const [goalTitle, setGoalTitle] = useState("calisthenics");
  const [streak, setStreak] = useState(streakProp ?? 0);
  const [setsToday, setSetsToday] = useState(todaySetsProp ?? 0);
  const [freezeCount, setFreezeCount] = useState(freezeCountProp ?? 0);
  const [notifyOn, setNotifyOn] = useState(false);
  const [status, setStatus] = useState("Set a daily time, then add it to your calendar.");
  const prompt = getComebackPrompt({ streak, setsToday, freezeCount });

  const hydratedFromParent =
    streakProp !== undefined &&
    todaySetsProp !== undefined &&
    freezeCountProp !== undefined &&
    goal !== undefined;

  useEffect(() => {
    if (hydratedFromParent) {
      setStreak(streakProp);
      setSetsToday(todaySetsProp);
      setFreezeCount(freezeCountProp);
      setGoalTitle(GOAL_TITLES[goal] ?? "calisthenics");
      return;
    }
    let cancelled = false;
    fetch("/api/state")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AthleteSnapshot | null) => {
        if (cancelled || !data) return;
        setStreak(data.profile.currentStreak);
        setSetsToday(data.todaySets.reduce((sum, log) => sum + log.sets, 0));
        setFreezeCount(data.profile.streakFreezes);
        setGoalTitle(GOAL_TITLES[data.profile.goal] ?? "calisthenics");
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [
    freezeCountProp,
    goal,
    hydratedFromParent,
    streakProp,
    todaySetsProp,
  ]);

  function downloadCalendar() {
    const ics = generateHabitIcs({
      timeHHMM: isValidHabitTime(timeHHMM) ? timeHHMM : "18:00",
      goalTitle,
      durationMin,
    });
    downloadIcsFile("repquest-daily-habit.ics", ics);
    setStatus("Calendar file downloaded. Open it to add the daily session.");
  }

  async function toggleNotifications() {
    if (typeof window === "undefined" || typeof Notification === "undefined") {
      setNotifyOn(false);
      setStatus("This browser does not support notifications. Use the calendar file instead.");
      return;
    }
    if (notifyOn) {
      setNotifyOn(false);
      setStatus("Browser reminders off.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNotifyOn(false);
        setStatus("Notifications blocked. The .ics download still works on any phone.");
        return;
      }
      setNotifyOn(true);
      new Notification("RepQuest habit reminder", {
        body: `Daily session at ${timeHHMM}. One set keeps the streak alive.`,
      });
      setStatus("Browser reminders on. Keep this tab available for the daily ping.");
    } catch {
      setNotifyOn(false);
      setStatus("Could not enable notifications. Download the calendar file instead.");
    }
  }

  return (
    <section className="rq-card w-full overflow-x-hidden rounded-[28px] p-4 text-[#f4f7fb]">
      <p className="text-xs uppercase tracking-[0.24em] text-[#C8F135]">Habit calendar</p>
      <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
        Daily session block
      </h2>
      <p className="mt-2 text-sm text-[#94A0B4]">
        Add a repeating RepQuest session to iOS, Android, or Google Calendar in one tap.
      </p>

      <label className="mt-3 block text-sm text-[#94A0B4]" htmlFor="habit-time">
        Session time
      </label>
      <input
        id="habit-time"
        type="time"
        value={timeHHMM}
        onChange={(event) => setTimeHHMM(event.target.value)}
        className="mt-1 min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
      />

      <label className="mt-3 block text-sm text-[#94A0B4]" htmlFor="habit-duration">
        Duration (minutes)
      </label>
      <input
        id="habit-duration"
        type="number"
        min={5}
        max={180}
        value={durationMin}
        onChange={(event) => setDurationMin(Number(event.target.value) || 30)}
        className="mt-1 min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
      />

      <button
        type="button"
        onClick={downloadCalendar}
        className="mt-3 min-h-[44px] w-full rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10]"
      >
        Add Daily Habit to Calendar (.ics)
      </button>
      <button
        type="button"
        onClick={() => void toggleNotifications()}
        className="mt-2 min-h-[44px] w-full rounded-full border border-white/15 px-4 text-sm font-bold"
      >
        {notifyOn ? "Turn off browser reminders" : "Enable browser reminders"}
      </button>

      {hideComebackPrompt ? null : (
        <article className="mt-4 rounded-2xl border border-[#C8F135]/20 bg-[#C8F135]/10 px-3 py-3">
          <p className="text-xs uppercase tracking-[0.18em] text-[#C8F135]">{prompt.title}</p>
          <p className="mt-1 text-sm leading-6">{prompt.message}</p>
          {prompt.actionLabel ? (
            <p className="mt-2 text-xs text-[#94A0B4]">{prompt.actionLabel} · then log the set.</p>
          ) : null}
        </article>
      )}

      <p className="mt-2 text-sm text-[#94A0B4]" aria-live="polite">
        {status}
      </p>
    </section>
  );
}

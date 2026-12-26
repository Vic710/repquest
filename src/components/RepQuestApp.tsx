"use client";

import { useEffect, useState } from "react";
import { Dashboard } from "@/components/Dashboard";
import {
  GuidedWorkoutMode,
  type GuidedSetLog,
} from "@/components/GuidedWorkoutMode";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { isAthleteLevel, isResolutionGoal } from "@/lib/workoutPlans";

type AppView = "dashboard" | "form" | "tutorial" | "tree" | "plan" | "progress";

const NAV: { id: AppView; label: string }[] = [
  { id: "dashboard", label: "Dashboard" },
  { id: "form", label: "Form Checker" },
  { id: "tutorial", label: "3D Tutorial" },
  { id: "tree", label: "Skill Tree / RAG" },
  { id: "plan", label: "30-Day Plan" },
  { id: "progress", label: "Progress & Journey" },
];

export function RepQuestApp() {
  const [view, setView] = useState<AppView>("dashboard");
  const [journey, setJourney] = useState<AthleteSnapshot | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/state")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AthleteSnapshot | null) => {
        if (!cancelled && data) {
          setJourney(data);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshState() {
    const response = await fetch("/api/state");
    if (!response.ok) return;
    const data = (await response.json()) as AthleteSnapshot;
    setJourney(data);
  }

  async function completeGuidedSet(entry: GuidedSetLog) {
    const response = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseId: entry.exerciseId,
        exerciseName: entry.exerciseName,
        reps: entry.reps,
        sets: 1,
        holdSeconds: entry.holdSeconds ?? null,
        source: "guided",
        transcript: `Guided set ${entry.setNumber}: ${entry.exerciseName}`,
        languageCode: journey?.profile.preferredLanguage ?? "en-IN",
      }),
    });
    if (!response.ok) {
      throw new Error("Could not save the guided set.");
    }
    const saved = (await response.json()) as { state: AthleteSnapshot };
    setJourney(saved.state);
  }

  async function completeGuidedDay(dayNumber: number) {
    const response = await fetch("/api/plan-days", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayNumber }),
    });
    if (!response.ok) return;
    const saved = (await response.json()) as { state: AthleteSnapshot };
    setJourney(saved.state);
  }

  const goal = journey?.profile.goal;
  const level = journey?.profile.level;

  return (
    <div className="rq-grid min-h-screen">
      <nav className="mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pt-4">
        {NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setView(item.id);
              if (item.id === "tutorial") {
                void fetch("/api/events", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ eventType: "tutorial_viewed" }),
                });
              }
              if (item.id === "plan" || item.id === "progress") {
                void refreshState();
              }
            }}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              view === item.id ? "bg-[#b8ff2c] text-[#090c12]" : "border border-white/10 bg-white/5"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {view === "plan" ? (
        <main className="mx-auto max-w-7xl px-4 py-4">
          <GuidedWorkoutMode
            key={`${goal ?? "first_pullup"}-${level ?? "beginner"}-${journey?.profile.preferredLanguage ?? "en-IN"}`}
            goal={goal && isResolutionGoal(goal) ? goal : "first_pullup"}
            level={level && isAthleteLevel(level) ? level : "beginner"}
            languageCode={journey?.profile.preferredLanguage ?? "en-IN"}
            completedDays={journey?.completedDays ?? []}
            onCompleteSet={completeGuidedSet}
            onCompleteDay={(dayNumber) => {
              void completeGuidedDay(dayNumber);
            }}
          />
        </main>
      ) : (
        <Dashboard
          view={view}
          hideNav
          snapshot={journey}
          onSnapshot={setJourney}
        />
      )}
    </div>
  );
}

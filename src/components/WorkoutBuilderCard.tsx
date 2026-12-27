"use client";

import { useState } from "react";
import { parseHoldOrReps } from "@/lib/workoutBuilder";
import type { AthleteSnapshot } from "@/lib/athlete-state";

const EQUIPMENT = [
  { id: "none", label: "No gear" },
  { id: "pullup-bar", label: "Pull-up bar" },
  { id: "dip-bars", label: "Dip bars" },
  { id: "rings", label: "Rings" },
] as const;
const DURATIONS = [10, 20, 30] as const;
const FOCUSES = ["push", "pull", "legs", "core", "full-body"] as const;
const LEVELS = ["beginner", "intermediate", "advanced"] as const;

interface WorkoutExercise {
  name: string;
  sets: number;
  repsOrSeconds: string;
  restSec: number;
  cue: string;
}

interface WorkoutPlan {
  title: string;
  durationMin: number;
  warmupNote: string;
  exercises: WorkoutExercise[];
  coachIntro: string;
}

export function WorkoutBuilderCard({
  language,
  level,
  onLogged,
  onStartWorkout,
}: {
  language: string;
  level: string;
  onLogged?: (payload: {
    log: {
      id: string;
      exerciseName: string;
      reps: number;
      holdSeconds: number | null;
      xpEarned: number;
    };
    celebrations?: string[];
    state: AthleteSnapshot;
  }) => void;
  onStartWorkout?: (plan: WorkoutPlan) => void;
}) {
  const [equipment, setEquipment] = useState<(typeof EQUIPMENT)[number]["id"]>("none");
  const [durationMin, setDurationMin] = useState<(typeof DURATIONS)[number]>(20);
  const [focus, setFocus] = useState<(typeof FOCUSES)[number]>("full-body");
  const [athleteLevel, setAthleteLevel] = useState<(typeof LEVELS)[number]>(
    LEVELS.includes(level as (typeof LEVELS)[number]) ? (level as (typeof LEVELS)[number]) : "beginner",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<WorkoutPlan | null>(null);
  const [logged, setLogged] = useState<string | null>(null);
  const [sectionOpen, setSectionOpen] = useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/workout-builder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equipment,
          durationMin,
          focus,
          level: athleteLevel,
          language,
        }),
      });
      const data = (await response.json()) as WorkoutPlan & { error?: string };
      if (!response.ok) throw new Error(data.error || "Could not build that workout.");
      setPlan(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not build that workout.");
    } finally {
      setBusy(false);
    }
  }

  async function logExercise(exercise: WorkoutExercise) {
    const parsed = parseHoldOrReps(exercise.repsOrSeconds);
    const response = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseName: exercise.name,
        exerciseId: exercise.name,
        reps: parsed.reps,
        sets: 1,
        holdSeconds: parsed.holdSeconds,
        source: "manual",
        transcript: `Workout builder: ${exercise.name}`,
        languageCode: language,
      }),
    });
    const data = (await response.json()) as {
      error?: string;
      log: {
        id: string;
        exerciseName: string;
        reps: number;
        holdSeconds: number | null;
        xpEarned: number;
      };
      celebrations?: string[];
      state: AthleteSnapshot;
    };
    if (!response.ok) {
      setError(data.error || "Could not log that exercise.");
      return;
    }
    setLogged(exercise.name);
    onLogged?.(data);
  }

  return (
    <section className="rq-card mb-4 overflow-x-hidden rounded-[28px] p-4">
      <button
        type="button"
        aria-expanded={sectionOpen}
        onClick={() => setSectionOpen((value) => !value)}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left"
      >
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-[#C8F135]">AI workout builder</p>
          <h2 className="font-[family-name:var(--font-bebas)] text-3xl leading-none text-[#F4F6F8]">
            Build a custom session
          </h2>
        </div>
        <span className="text-xl font-bold text-[#94A0B4]" aria-hidden>
          {sectionOpen ? "−" : "+"}
        </span>
      </button>
      {sectionOpen ? (
        <div className="mt-3 border-t border-white/10 pt-3">
      <PillRow
        label="Equipment"
        options={EQUIPMENT.map((item) => item.label)}
        selected={EQUIPMENT.find((item) => item.id === equipment)?.label ?? "No gear"}
        onSelect={(label) => {
          const match = EQUIPMENT.find((item) => item.label === label);
          if (match) setEquipment(match.id);
        }}
      />
      <PillRow
        label="Duration"
        options={DURATIONS.map((item) => `${item} min`)}
        selected={`${durationMin} min`}
        onSelect={(label) => setDurationMin(Number(label.replace(" min", "")) as 10 | 20 | 30)}
      />
      <PillRow
        label="Focus"
        options={[...FOCUSES]}
        selected={focus}
        onSelect={(label) => setFocus(label as (typeof FOCUSES)[number])}
      />
      <PillRow
        label="Level"
        options={[...LEVELS]}
        selected={athleteLevel}
        onSelect={(label) => setAthleteLevel(label as (typeof LEVELS)[number])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => void generate()}
        className="mt-3 min-h-[44px] w-full rounded-2xl bg-[#C8F135] px-4 py-2 text-sm font-bold text-[#0A0C10] disabled:opacity-50"
      >
        {busy ? "Building routine…" : "Generate workout"}
      </button>
      {error ? (
        <p className="mt-3 rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {plan ? (
        <div className="mt-4 space-y-3">
          <h3 className="font-[family-name:var(--font-bebas)] text-2xl">{plan.title}</h3>
          <p className="text-sm text-[#d7e0ee]">{plan.coachIntro}</p>
          <p className="text-xs text-[#94A0B4]">{plan.warmupNote}</p>
          {onStartWorkout ? (
            <button
              type="button"
              onClick={() => onStartWorkout(plan)}
              className="min-h-[48px] w-full rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10]"
            >
              Start workout
            </button>
          ) : null}
          {plan.exercises.map((exercise) => (
            <div key={exercise.name} className="rounded-2xl border border-white/10 bg-white/5 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{exercise.name}</p>
                <p className="text-xs text-[#94A0B4]">
                  {exercise.sets} × {exercise.repsOrSeconds} · rest {exercise.restSec}s
                </p>
              </div>
              <p className="mt-1 text-sm text-[#c5d0e0]">{exercise.cue}</p>
              <button
                type="button"
                onClick={() => void logExercise(exercise)}
                className="mt-2 min-h-[44px] rounded-full bg-[#C8F135] px-4 py-2 text-xs font-bold text-[#0A0C10]"
              >
                {logged === exercise.name ? "Logged" : "Log set"}
              </button>
            </div>
          ))}
        </div>
      ) : null}
        </div>
      ) : (
        <p className="mt-2 text-sm text-[#94A0B4]">
          Tap + to generate a custom session from your gear, time, and focus.
        </p>
      )}
    </section>
  );
}

function PillRow({
  label,
  options,
  selected,
  onSelect,
}: {
  label: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="mt-3">
      <p className="mb-1 text-xs uppercase tracking-wider text-[#94A0B4]">{label}</p>
      <div className="rq-pill-scroll">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onSelect(option)}
            className={`min-h-[44px] shrink-0 rounded-full px-3 py-2 text-xs font-semibold ${
              selected === option
                ? "bg-[#C8F135] text-[#0A0C10]"
                : "border border-white/15 bg-white/5 text-[#eaffb0]"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

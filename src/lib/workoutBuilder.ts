import { retrieveCorpus, retrieveNodes } from "@/lib/rag";

export type WorkoutEquipment = "none" | "pullup-bar" | "dip-bars" | "rings";
export type WorkoutFocus = "push" | "pull" | "legs" | "core" | "full-body";
export type WorkoutLevel = "beginner" | "intermediate" | "advanced";
export type WorkoutDuration = 10 | 20 | 30;

export interface WorkoutExercise {
  name: string;
  sets: number;
  repsOrSeconds: string;
  restSec: number;
  cue: string;
}

export interface WorkoutPlan {
  title: string;
  durationMin: WorkoutDuration;
  warmupNote: string;
  exercises: WorkoutExercise[];
  coachIntro: string;
  model: string;
}

export const WORKOUT_EQUIPMENT: WorkoutEquipment[] = [
  "none",
  "pullup-bar",
  "dip-bars",
  "rings",
];
export const WORKOUT_FOCUS: WorkoutFocus[] = ["push", "pull", "legs", "core", "full-body"];
export const WORKOUT_LEVELS: WorkoutLevel[] = ["beginner", "intermediate", "advanced"];
export const WORKOUT_DURATIONS: WorkoutDuration[] = [10, 20, 30];

const FOCUS_QUERY: Record<WorkoutFocus, string> = {
  push: "push-up dip handstand",
  pull: "pull-up row hang",
  legs: "squat lunge pistol",
  core: "plank hollow l-sit",
  "full-body": "push-up pull-up squat plank",
};

function exerciseCount(durationMin: WorkoutDuration): number {
  if (durationMin === 10) return 3;
  if (durationMin === 20) return 4;
  return 5;
}

function levelVolume(level: WorkoutLevel): { sets: number; reps: string; restSec: number } {
  if (level === "advanced") return { sets: 4, reps: "6", restSec: 90 };
  if (level === "intermediate") return { sets: 3, reps: "8", restSec: 75 };
  return { sets: 3, reps: "10", restSec: 60 };
}

function equipmentOk(name: string, equipment: WorkoutEquipment): boolean {
  const lower = name.toLowerCase();
  if (equipment === "none") {
    return !/(pull-up|chin-up|dip|ring|muscle-up|hang)/.test(lower);
  }
  if (equipment === "pullup-bar") {
    return !/(ring)/.test(lower);
  }
  if (equipment === "dip-bars") {
    return !/(ring|pull-up|chin-up)/.test(lower);
  }
  return true;
}

export function fallbackWorkout(input: {
  equipment: WorkoutEquipment;
  durationMin: WorkoutDuration;
  focus: WorkoutFocus;
  level: WorkoutLevel;
}): WorkoutPlan {
  const volume = levelVolume(input.level);
  const query = `${FOCUS_QUERY[input.focus]} ${input.equipment} ${input.level}`;
  const nodes = retrieveNodes(query, 6).filter((node) => equipmentOk(node.name, input.equipment));
  const corpus = retrieveCorpus(query, 8).filter((exercise) =>
    equipmentOk(exercise.name, input.equipment),
  );
  const names = [
    ...nodes.map((node) => ({
      name: node.name,
      cue: node.formCues[0] ?? node.unlockBenchmark,
    })),
    ...corpus.map((exercise) => ({
      name: exercise.name,
      cue: exercise.instructions[0] ?? exercise.name,
    })),
  ];
  const unique: { name: string; cue: string }[] = [];
  for (const item of names) {
    if (unique.some((entry) => entry.name === item.name)) continue;
    unique.push(item);
    if (unique.length >= exerciseCount(input.durationMin)) break;
  }
  if (unique.length === 0) {
    unique.push({
      name: input.focus === "pull" ? "Scapular Retraction" : "Bodyweight Tempo Reps",
      cue: "Move slowly, keep the ribs down, and stop if a joint feels sharp.",
    });
  }

  return {
    title: `${input.durationMin}-min ${input.focus} session`,
    durationMin: input.durationMin,
    warmupNote: "2 minutes of easy joint circles, then one rehearsal set of the first drill.",
    exercises: unique.map((item) => ({
      name: item.name,
      sets: volume.sets,
      repsOrSeconds: /plank|hold|hang|sit/.test(item.name.toLowerCase()) ? "20s" : volume.reps,
      restSec: volume.restSec,
      cue: item.cue,
    })),
    coachIntro: `A ${input.level} ${input.focus} routine using ${input.equipment.replace("-", " ")}. Keep every rep honest.`,
    model: "rag-fallback",
  };
}

export function normalizeWorkoutPlan(
  raw: Record<string, unknown> | null,
  fallback: WorkoutPlan,
  model: string,
): WorkoutPlan {
  const exercises = Array.isArray(raw?.exercises)
    ? raw.exercises
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const row = item as Record<string, unknown>;
          const name = String(row.name ?? "").trim();
          if (!name) return null;
          return {
            name,
            sets: Math.max(1, Math.round(Number(row.sets ?? 3))),
            repsOrSeconds: String(row.repsOrSeconds ?? "8"),
            restSec: Math.max(15, Math.round(Number(row.restSec ?? 60))),
            cue: String(row.cue ?? "Control the eccentric."),
          };
        })
        .filter((item): item is WorkoutExercise => Boolean(item))
    : fallback.exercises;

  return {
    title: String(raw?.title ?? fallback.title).trim() || fallback.title,
    durationMin: fallback.durationMin,
    warmupNote: String(raw?.warmupNote ?? fallback.warmupNote).trim() || fallback.warmupNote,
    exercises: exercises.length ? exercises.slice(0, 6) : fallback.exercises,
    coachIntro: String(raw?.coachIntro ?? fallback.coachIntro).trim() || fallback.coachIntro,
    model,
  };
}

export function parseHoldOrReps(repsOrSeconds: string): { reps: number; holdSeconds: number | null } {
  const hold = repsOrSeconds.match(/(\d+)\s*s/i);
  if (hold) {
    return { reps: 0, holdSeconds: Number(hold[1]) };
  }
  const reps = Number(repsOrSeconds.replace(/[^\d]/g, ""));
  return { reps: Number.isFinite(reps) && reps > 0 ? reps : 8, holdSeconds: null };
}

import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import { fuzzyRank, prepareQueryTokens } from "@/lib/fuzzySearch";
import type { WorkoutExerciseInput } from "@/lib/workoutSession";
import type { LanguageCode } from "@/lib/types";

export type ProgramLevel = "All Levels" | "Beginner" | "Intermediate";

export type ProgramExerciseTarget =
  | { kind: "reps"; reps: number }
  | { kind: "hold"; seconds: number };

export interface ProgramExercise {
  exerciseName: string;
  sets: number;
  target: ProgramExerciseTarget;
  restSec: number;
  regression: string;
  progression: string;
}

export interface ProgramDay {
  dayNumber: number;
  title: string;
  exercises: ProgramExercise[];
}

export interface EvidenceProgram {
  id: string;
  title: string;
  level: ProgramLevel;
  scheduleLabel: string;
  durationWeeks: number;
  equipment: string;
  evidenceSummary: string;
  sourceName: string;
  days: ProgramDay[];
}

function ex(
  exerciseName: string,
  sets: number,
  target: ProgramExerciseTarget,
  restSec: number,
  regression: string,
  progression: string,
): ProgramExercise {
  return { exerciseName, sets, target, restSec, regression, progression };
}

const BWF_RR: EvidenceProgram = {
  id: "bwf-recommended-routine",
  title: "r/bodyweightfitness Recommended Routine",
  level: "All Levels",
  scheduleLabel: "3 days/wk",
  durationWeeks: 8,
  equipment: "Pull-up bar + dip station or chairs",
  sourceName: "r/bodyweightfitness Recommended Routine + Schoenfeld et al. volume/frequency research",
  evidenceSummary:
    "Community-vetted paired supersets (~9–12 hard sets per pattern weekly) at 2–3×/wk frequency aligned with hypertrophy/strength volume literature.",
  days: [
    {
      dayNumber: 1,
      title: "Full Body A — Pull & Squat pairs",
      exercises: [
        ex("Pull-Ups", 3, { kind: "reps", reps: 8 }, 90, "Too hard? Jumping pull-ups or band-assisted.", "Too easy? Weighted pull-ups or chest-to-bar."),
        ex("Bodyweight Squats", 3, { kind: "reps", reps: 12 }, 90, "Too hard? Box squats to a chair.", "Too easy? Bulgarian split squats."),
        ex("Romanian Deadlift (bodyweight hinge)", 3, { kind: "reps", reps: 10 }, 90, "Too hard? Good-morning hinges with hands on hips.", "Too easy? Single-leg RDL."),
        ex("Plank", 3, { kind: "hold", seconds: 45 }, 60, "Too hard? Knee plank.", "Too easy? RKC plank 60s."),
      ],
    },
    {
      dayNumber: 2,
      title: "Full Body B — Dip, row, push, core triplet",
      exercises: [
        ex("Parallel Bar Dips", 3, { kind: "reps", reps: 8 }, 90, "Too hard? Bench dips or chair dips.", "Too easy? Ring dips or weighted dips."),
        ex("Inverted Rows", 3, { kind: "reps", reps: 10 }, 90, "Too hard? Higher bar angle rows.", "Too easy? Feet-elevated rows."),
        ex("Push-Ups", 3, { kind: "reps", reps: 12 }, 90, "Too hard? Incline push-ups on a table.", "Too easy? Decline or diamond push-ups."),
        ex("Hanging Knee Raises", 3, { kind: "reps", reps: 10 }, 60, "Too hard? Lying knee raises.", "Too easy? Straight-leg raises."),
      ],
    },
    {
      dayNumber: 3,
      title: "Full Body C — Variation emphasis",
      exercises: [
        ex("Chin-Ups", 3, { kind: "reps", reps: 6 }, 90, "Too hard? Negatives or band chin-ups.", "Too easy? Towel grip or weighted."),
        ex("Walking Lunges", 3, { kind: "reps", reps: 10 }, 90, "Too hard? Static split squats.", "Too easy? Jump lunges (low rep)."),
        ex("Push-Ups (pause)", 3, { kind: "reps", reps: 8 }, 90, "Too hard? Knee push-ups with 2s pause.", "Too easy? Pseudo planche lean push-ups."),
        ex("Side Plank", 3, { kind: "hold", seconds: 30 }, 45, "Too hard? Knee side plank.", "Too easy? Star plank 45s."),
        ex("Dead Bug", 3, { kind: "reps", reps: 8 }, 45, "Too hard? Heel taps only.", "Too easy? Extended hollow dead bug."),
      ],
    },
  ],
};

const ZERO_PULLUP: EvidenceProgram = {
  id: "zero-to-first-pullup",
  title: "Zero-to-First Pull-Up",
  level: "Beginner",
  scheduleLabel: "3 days/wk",
  durationWeeks: 6,
  equipment: "Pull-up bar",
  sourceName: "Eccentric overload research + Steven Low, Overcoming Gravity",
  evidenceSummary:
    "Scapular control, dead hangs, slow 5s negatives, and rows build pulling strength without kipping before your first clean rep.",
  days: [
    {
      dayNumber: 1,
      title: "Hang & scap control",
      exercises: [
        ex("Active Dead Hang", 4, { kind: "hold", seconds: 20 }, 75, "Too hard? Feet-assisted hang.", "Too easy? One-arm assisted hang."),
        ex("Scapular Pulls", 3, { kind: "reps", reps: 10 }, 60, "Too hard? Scap shrugs on floor.", "Too easy? Full pull attempt from hang."),
        ex("Australian Rows", 3, { kind: "reps", reps: 10 }, 75, "Too hard? Higher bar angle.", "Too easy? Feet elevated rows."),
      ],
    },
    {
      dayNumber: 2,
      title: "Eccentric negatives & rows",
      exercises: [
        ex("Negative Pull-Ups (5s lower)", 4, { kind: "reps", reps: 3 }, 120, "Too hard? 3s negatives with jump assist.", "Too easy? 8s negatives."),
        ex("Inverted Rows", 3, { kind: "reps", reps: 8 }, 75, "Too hard? Doorframe rows.", "Too easy? Towel rows."),
        ex("Band-Assisted Pull-Ups", 3, { kind: "reps", reps: 6 }, 90, "Too hard? Heavier band.", "Too easy? Lighter band or unassisted."),
      ],
    },
    {
      dayNumber: 3,
      title: "Top hold & pulling volume",
      exercises: [
        ex("Flexed-Arm Hang", 3, { kind: "hold", seconds: 15 }, 90, "Too hard? Chin-over-bar with feet help.", "Too easy? Towel hang."),
        ex("Pull-Up Attempts", 5, { kind: "reps", reps: 1 }, 120, "Too hard? Jump to chin and hold.", "Too easy? Add a second rep per set."),
        ex("Dead Hang", 2, { kind: "hold", seconds: 40 }, 60, "Too hard? 20s hangs.", "Too easy? Active hang 40s."),
      ],
    },
  ],
};

const HYBRID_NO_EQ: EvidenceProgram = {
  id: "hybrid-no-equipment",
  title: "Full-Body No-Equipment Foundation",
  level: "Beginner",
  scheduleLabel: "4 days/wk",
  durationWeeks: 6,
  equipment: "No equipment",
  sourceName: "Hampton Liu, Hybrid Calisthenics movement ladder",
  evidenceSummary:
    "Scalable push, pull, squat, bridge, and twist progressions with wall/incline regressions so beginners train anywhere.",
  days: [
    {
      dayNumber: 1,
      title: "Push + core",
      exercises: [
        ex("Push-Ups", 3, { kind: "reps", reps: 10 }, 60, "Too hard? Wall or knee push-ups.", "Too easy? Diamond push-ups."),
        ex("Plank", 3, { kind: "hold", seconds: 40 }, 45, "Too hard? Knee plank.", "Too easy? Shoulder-tap plank."),
        ex("Lying Leg Raises", 3, { kind: "reps", reps: 12 }, 45, "Too hard? Bent-knee raises.", "Too easy? Slow negatives to floor."),
      ],
    },
    {
      dayNumber: 2,
      title: "Pull + squats",
      exercises: [
        ex("Doorframe Rows", 3, { kind: "reps", reps: 12 }, 60, "Too hard? Higher elbow angle.", "Too easy? Single-arm doorway row."),
        ex("Bodyweight Squats", 4, { kind: "reps", reps: 15 }, 60, "Too hard? Chair sit-to-stand.", "Too easy? Pulse squats."),
        ex("Reverse Snow Angels", 2, { kind: "reps", reps: 15 }, 45, "Too hard? Smaller range.", "Too easy? Prone Y-T raises."),
      ],
    },
    {
      dayNumber: 3,
      title: "Bridges + mobility",
      exercises: [
        ex("Glute Bridge", 3, { kind: "reps", reps: 15 }, 45, "Too hard? Short-range bridge.", "Too easy? Single-leg bridge."),
        ex("Short Bridge Hold", 3, { kind: "hold", seconds: 30 }, 45, "Too hard? 15s holds.", "Too easy? Table bridge walkouts."),
        ex("World's Greatest Stretch", 2, { kind: "reps", reps: 6 }, 30, "Too hard? Half kneeling lunge only.", "Too easy? Add thoracic rotation pause."),
      ],
    },
    {
      dayNumber: 4,
      title: "Full-body conditioning",
      exercises: [
        ex("Burpees (no jump)", 3, { kind: "reps", reps: 8 }, 75, "Too hard? Step-back burpees.", "Too easy? Full burpees."),
        ex("Mountain Climbers", 3, { kind: "reps", reps: 20 }, 45, "Too hard? Slow marching.", "Too easy? Cross-body climbers."),
        ex("Squat Hold", 2, { kind: "hold", seconds: 45 }, 45, "Too hard? Quarter squat hold.", "Too easy? Pistol balance practice."),
      ],
    },
  ],
};

const UPPER_LOWER: EvidenceProgram = {
  id: "upper-lower-4day",
  title: "Calisthenics Upper / Lower Split",
  level: "Intermediate",
  scheduleLabel: "4 days/wk",
  durationWeeks: 8,
  equipment: "Pull-up bar + parallel bars or rings",
  sourceName: "Upper/lower 2×/wk frequency + Schoenfeld rep-range hypertrophy literature",
  evidenceSummary:
    "12–16 weekly sets per pattern split into heavy strength days (5–8 reps) and volume days (8–15 reps).",
  days: [
    {
      dayNumber: 1,
      title: "Upper strength",
      exercises: [
        ex("Weighted Pull-Ups", 4, { kind: "reps", reps: 5 }, 120, "Too hard? Bodyweight pull-ups 5×5.", "Too easy? Add weight or archer pull-ups."),
        ex("Ring Dips", 4, { kind: "reps", reps: 6 }, 120, "Too hard? Parallel bar dips.", "Too easy? Ring dip pause at bottom."),
        ex("Front Lever Tuck Hold", 3, { kind: "hold", seconds: 10 }, 90, "Too hard? Hanging knee tuck.", "Too easy? Adv. tuck lever."),
      ],
    },
    {
      dayNumber: 2,
      title: "Lower & core strength",
      exercises: [
        ex("Pistol Squats", 4, { kind: "reps", reps: 5 }, 90, "Too hard? Box pistols.", "Too easy? Deficit pistols."),
        ex("Nordic Curl Negatives", 3, { kind: "reps", reps: 4 }, 120, "Too hard? Partial range negatives.", "Too easy? Full Nordics."),
        ex("Hanging Leg Raises", 3, { kind: "reps", reps: 10 }, 60, "Too hard? Knee raises.", "Too easy? Toes to bar."),
      ],
    },
    {
      dayNumber: 3,
      title: "Upper volume",
      exercises: [
        ex("Chin-Ups", 4, { kind: "reps", reps: 10 }, 75, "Too hard? Band-assisted sets.", "Too easy? Close-grip chin volume."),
        ex("Push-Ups", 4, { kind: "reps", reps: 15 }, 60, "Too hard? Incline push-ups.", "Too easy? Ring push-ups."),
        ex("Face Pulls (band/towel)", 3, { kind: "reps", reps: 15 }, 45, "Too hard? Doorway rear delt squeeze.", "Too easy? Band face pulls paused."),
      ],
    },
    {
      dayNumber: 4,
      title: "Lower & conditioning",
      exercises: [
        ex("Jump Squats", 4, { kind: "reps", reps: 8 }, 75, "Too hard? Squat jumps with arm help.", "Too easy? Box jump squats."),
        ex("Walking Lunges", 3, { kind: "reps", reps: 12 }, 60, "Too hard? Static split squats.", "Too easy? Weighted vest lunges."),
        ex("Farmer Carry (bags)", 3, { kind: "hold", seconds: 40 }, 60, "Too hard? 20s carries.", "Too easy? Single-arm carries."),
      ],
    },
  ],
};

const HANDSTAND_LSIT: EvidenceProgram = {
  id: "handstand-lsit-mastery",
  title: "Handstand & L-Sit Skill Mastery",
  level: "Intermediate",
  scheduleLabel: "4 days/wk",
  durationWeeks: 8,
  equipment: "Wall + floor or parallettes",
  sourceName: "Steven Low, Overcoming Gravity isometric Prilepin tables",
  evidenceSummary:
    "Wrist prep plus sub-max holds (handstand line, scap depression, tuck-to-full L-sit) with full rest between quality efforts.",
  days: [
    {
      dayNumber: 1,
      title: "Handstand alignment & push",
      exercises: [
        ex("Wrist Prep Rocks", 2, { kind: "reps", reps: 10 }, 30, "Too hard? Kneeling wrist rocks.", "Too easy? Loaded wrist extensions."),
        ex("Chest-to-Wall Handstand", 5, { kind: "hold", seconds: 30 }, 90, "Too hard? Pike hold at wall.", "Too easy? Heel-pull balance taps."),
        ex("Pike Push-Ups", 3, { kind: "reps", reps: 8 }, 75, "Too hard? Elevated pike push-ups.", "Too easy? Wall HSPU negatives."),
      ],
    },
    {
      dayNumber: 2,
      title: "L-sit compression & pull",
      exercises: [
        ex("Seated Leg Lifts", 3, { kind: "reps", reps: 12 }, 45, "Too hard? Bent-knee lifts.", "Too easy? V-ups slow."),
        ex("Tuck L-Sit Hold", 5, { kind: "hold", seconds: 12 }, 90, "Too hard? Foot-supported tuck.", "Too easy? Single-leg L-sit."),
        ex("Scapular Dips", 3, { kind: "reps", reps: 10 }, 60, "Too hard? Bench scap shrugs.", "Too easy? Ring support holds."),
      ],
    },
    {
      dayNumber: 3,
      title: "Wall balance & core",
      exercises: [
        ex("Wall Handstand Shoulder Taps", 3, { kind: "reps", reps: 6 }, 90, "Too hard? Wall plank shoulder rocks.", "Too easy? Freestanding kick-ups."),
        ex("Hollow Body Hold", 4, { kind: "hold", seconds: 30 }, 60, "Too hard? Tuck hollow.", "Too easy? Hollow rocks 40s."),
        ex("Compression Sit", 3, { kind: "reps", reps: 8 }, 45, "Too hard? Heels lifted sit.", "Too easy? Straddle sit lifts."),
      ],
    },
    {
      dayNumber: 4,
      title: "Mobility & isometric holds",
      exercises: [
        ex("Down Dog to Pike Rocks", 2, { kind: "reps", reps: 10 }, 30, "Too hard? Cat-cow only.", "Too easy? Elevated pike pulses."),
        ex("Freestanding Handstand Attempts", 6, { kind: "hold", seconds: 10 }, 120, "Too hard? Wall-facing holds.", "Too easy? Longer balance blocks."),
        ex("Full L-Sit Hold", 4, { kind: "hold", seconds: 8 }, 120, "Too hard? Tuck L-sit.", "Too easy? V-sit progression."),
      ],
    },
  ],
};

const BUSY_15: EvidenceProgram = {
  id: "busy-day-15min",
  title: "15-Min Minimum Effective Dose",
  level: "All Levels",
  scheduleLabel: "3 days/wk",
  durationWeeks: 4,
  equipment: "No equipment",
  sourceName: "Iversen et al. (2021), No Time to Lift? minimum-effective-dose review",
  evidenceSummary:
    "~4–6 hard compound sets per week near failure can maintain and build strength when time is limited.",
  days: [
    {
      dayNumber: 1,
      title: "Push + squat EMOM",
      exercises: [
        ex("Push-Ups", 2, { kind: "reps", reps: 12 }, 45, "Too hard? Incline push-ups.", "Too easy? Decline push-ups."),
        ex("Bodyweight Squats", 2, { kind: "reps", reps: 15 }, 45, "Too hard? Chair squats.", "Too easy? Jump squats low rep."),
        ex("Plank", 1, { kind: "hold", seconds: 45 }, 30, "Too hard? 25s knee plank.", "Too easy? 60s plank."),
      ],
    },
    {
      dayNumber: 2,
      title: "Pull + hinge circuit",
      exercises: [
        ex("Inverted Rows (table)", 2, { kind: "reps", reps: 10 }, 45, "Too hard? Higher angle rows.", "Too easy? Feet-up rows."),
        ex("Good Mornings", 2, { kind: "reps", reps: 12 }, 45, "Too hard? Hip hinge without load.", "Too easy? Single-leg hinge."),
        ex("Side Plank", 2, { kind: "hold", seconds: 25 }, 30, "Too hard? Knee side plank.", "Too easy? 40s per side."),
      ],
    },
    {
      dayNumber: 3,
      title: "Full-body AMRAP finisher",
      exercises: [
        ex("Burpees (step-back)", 2, { kind: "reps", reps: 6 }, 60, "Too hard? Squat thrust only.", "Too easy? Full burpees."),
        ex("Lunges", 2, { kind: "reps", reps: 10 }, 45, "Too hard? Static split squats.", "Too easy? Jump lunges."),
        ex("Hollow Hold", 1, { kind: "hold", seconds: 35 }, 30, "Too hard? Dead bug 10 reps.", "Too easy? Hollow rocks."),
      ],
    },
  ],
};

export const PROGRAMS_CATALOG: EvidenceProgram[] = [
  BWF_RR,
  ZERO_PULLUP,
  HYBRID_NO_EQ,
  UPPER_LOWER,
  HANDSTAND_LSIT,
  BUSY_15,
];

export const FOLLOWED_PROGRAM_STORAGE_KEY = "repquest.followed-program.v1";

function slugId(name: string, dayNumber: number, index: number): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return `prog-${dayNumber}-${index}-${base || "move"}`;
}

export function programDayToWorkoutExercises(day: ProgramDay): WorkoutExerciseInput[] {
  return day.exercises.map((exercise, index) => ({
    id: slugId(exercise.exerciseName, day.dayNumber, index),
    name: exercise.exerciseName,
    targetSets: exercise.sets,
    targetReps: exercise.target.kind === "reps" ? exercise.target.reps : 0,
    targetHoldSeconds: exercise.target.kind === "hold" ? exercise.target.seconds : null,
    restSec: exercise.restSec,
  }));
}

export function programDayToActiveSession(
  program: EvidenceProgram,
  day: ProgramDay,
  languageCode: LanguageCode,
): ActiveWorkoutSession {
  return {
    title: `${program.title} · Day ${day.dayNumber} · ${day.title}`,
    languageCode,
    logSource: "guided",
    exercises: programDayToWorkoutExercises(day).map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      targetSets: exercise.targetSets,
      targetReps: exercise.targetReps,
      targetHoldSeconds: exercise.targetHoldSeconds,
      restSec: exercise.restSec ?? 90,
    })),
  };
}

export function getProgramById(id: string): EvidenceProgram | undefined {
  return PROGRAMS_CATALOG.find((program) => program.id === id);
}

export type ProgramCatalogFilter = {
  level?: "Beginner" | "Intermediate";
  noEquipmentOnly?: boolean;
};

export function searchPrograms(programs: EvidenceProgram[], query: string): EvidenceProgram[] {
  if (prepareQueryTokens(query).length === 0) return programs;
  return fuzzyRank(programs, query, {
    getFields: (program) => [
      { text: program.title, weight: 1.25 },
      { text: program.evidenceSummary, weight: 0.5 },
      { text: program.equipment, weight: 0.45 },
      { text: program.level, weight: 0.35 },
      { text: program.sourceName, weight: 0.3 },
      { text: program.days.map((day) => `${day.title} ${day.exercises.map((e) => e.exerciseName).join(" ")}`).join(" "), weight: 0.55 },
    ],
    minScore: 28,
    requireAllTokens: true,
  }).map((entry) => entry.item);
}

export function filterPrograms(
  programs: EvidenceProgram[],
  filter: ProgramCatalogFilter,
): EvidenceProgram[] {
  return programs.filter((program) => {
    if (
      filter.noEquipmentOnly &&
      !program.equipment.toLowerCase().startsWith("no equipment")
    ) {
      return false;
    }
    if (!filter.level) return true;
    if (program.level === "All Levels") return true;
    return program.level === filter.level;
  });
}

export function formatProgramTarget(exercise: ProgramExercise): string {
  if (exercise.target.kind === "hold") return `${exercise.target.seconds}s`;
  return `${exercise.target.reps} reps`;
}
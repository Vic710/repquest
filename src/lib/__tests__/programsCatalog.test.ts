import { describe, expect, it } from "vitest";
import {
  PROGRAMS_CATALOG,
  filterPrograms,
  getProgramById,
  programDayToActiveSession,
  programDayToWorkoutExercises,
} from "@/lib/programsCatalog";
import { defaultEntryForSet } from "@/lib/workoutSession";

const EXPECTED_IDS = [
  "bwf-recommended-routine",
  "zero-to-first-pullup",
  "hybrid-no-equipment",
  "upper-lower-4day",
  "handstand-lsit-mastery",
  "busy-day-15min",
] as const;

describe("programsCatalog", () => {
  it("exposes six distinct evidence-backed programs", () => {
    expect(PROGRAMS_CATALOG).toHaveLength(6);
    expect(PROGRAMS_CATALOG.map((p) => p.id).sort()).toEqual([...EXPECTED_IDS].sort());
  });

  it("validates structure for every program, day, and exercise", () => {
    for (const program of PROGRAMS_CATALOG) {
      expect(program.title.length).toBeGreaterThan(3);
      expect(program.days.length).toBeGreaterThanOrEqual(3);
      expect(program.evidenceSummary.length).toBeGreaterThan(20);
      expect(program.sourceName.length).toBeGreaterThan(5);
      for (const day of program.days) {
        expect(day.exercises.length).toBeGreaterThan(0);
        for (const exercise of day.exercises) {
          expect(exercise.sets).toBeGreaterThanOrEqual(1);
          expect(exercise.restSec).toBeGreaterThanOrEqual(0);
          expect(exercise.regression.trim().length).toBeGreaterThan(8);
          expect(exercise.progression.trim().length).toBeGreaterThan(8);
          if (exercise.target.kind === "reps") {
            expect(exercise.target.reps).toBeGreaterThan(0);
          } else {
            expect(exercise.target.seconds).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it("filters by level and no-equipment", () => {
    const beginner = filterPrograms(PROGRAMS_CATALOG, { level: "Beginner" });
    expect(beginner.every((p) => p.level === "Beginner" || p.level === "All Levels")).toBe(true);
    expect(beginner.some((p) => p.id === "zero-to-first-pullup")).toBe(true);

    const intermediate = filterPrograms(PROGRAMS_CATALOG, { level: "Intermediate" });
    expect(intermediate.some((p) => p.id === "upper-lower-4day")).toBe(true);

    const noEq = filterPrograms(PROGRAMS_CATALOG, { noEquipmentOnly: true });
    expect(noEq.map((p) => p.id).sort()).toEqual(
      ["busy-day-15min", "hybrid-no-equipment"].sort(),
    );
  });

  it("looks up programs by id", () => {
    expect(getProgramById("bwf-recommended-routine")?.title).toContain("bodyweightfitness");
    expect(getProgramById("missing")).toBeUndefined();
  });

  it("converts program days into LiveWorkoutSession-ready exercises", () => {
    const program = getProgramById("zero-to-first-pullup")!;
    const day = program.days[0]!;
    const inputs = programDayToWorkoutExercises(day);
    expect(inputs.length).toBe(day.exercises.length);
    for (const input of inputs) {
      expect(input.id.length).toBeGreaterThan(2);
      expect(input.targetSets).toBeGreaterThan(0);
      expect(input.targetHoldSeconds != null || input.targetReps > 0).toBe(true);
    }

    const holdMove = inputs.find((i) => i.targetHoldSeconds != null);
    const repMove = inputs.find((i) => i.targetReps > 0);
    expect(holdMove).toBeDefined();
    expect(repMove).toBeDefined();

    const session = programDayToActiveSession(program, day, "en-IN");
    expect(session.exercises).toHaveLength(day.exercises.length);
    expect(session.logSource).toBe("guided");
    expect(session.title).toContain("Day 1");

    const flatHold = {
      exerciseId: holdMove!.id,
      exerciseName: holdMove!.name,
      setNumber: 1,
      setsInExercise: holdMove!.targetSets,
      exerciseIndex: 0,
      targetReps: 0,
      targetHoldSeconds: holdMove!.targetHoldSeconds,
      restSec: holdMove!.restSec ?? 90,
    };
    expect(defaultEntryForSet(flatHold)).toBeGreaterThan(0);
  });
});
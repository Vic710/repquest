import type { EquipmentOption } from "@/lib/userProfile";
import type { PlanDay, PrescribedExercise, ResolutionGoal } from "@/lib/workoutPlans";

const BAR_PULL_IDS = new Set([
  "pull-dead-hang",
  "pull-scapular",
  "pull-australian",
  "pull-band-assist",
  "pull-negatives",
  "pull-ups",
  "pull-archer",
  "skills-mu-transition",
]);

function swapExercise(template: PrescribedExercise, replacement: PrescribedExercise): PrescribedExercise {
  return {
    ...replacement,
    sets: template.sets,
    restSeconds: template.restSeconds,
    targetReps: replacement.targetReps ?? template.targetReps,
    targetHoldSeconds: replacement.targetHoldSeconds ?? template.targetHoldSeconds,
  };
}

const NO_EQUIPMENT_SWAPS: Record<string, PrescribedExercise> = {
  "pull-dead-hang": {
    exerciseId: "core-hollow",
    name: "Hollow Body Hold",
    sets: 3,
    targetHoldSeconds: 20,
    restSeconds: 45,
    formCue: "Low back glued down; shoulders and legs hover.",
  },
  "pull-scapular": {
    exerciseId: "pull-prone-ytw",
    name: "Prone Y-T-W Scapular Raises",
    sets: 3,
    targetReps: 8,
    restSeconds: 45,
    formCue: "Lift the chest lightly; squeeze shoulder blades on each letter shape.",
  },
  "pull-australian": {
    exerciseId: "pull-floor-row",
    name: "Towel Doorway / Floor Rows",
    sets: 3,
    targetReps: 8,
    restSeconds: 60,
    formCue: "Body in one line; pull elbows to ribs using a towel or table edge.",
  },
  "pull-band-assist": {
    exerciseId: "push-incline",
    name: "Incline Push-Ups",
    sets: 3,
    targetReps: 8,
    restSeconds: 60,
    formCue: "Hands elevated, hollow body, full lockout each rep.",
  },
  "pull-negatives": {
    exerciseId: "pull-floor-row",
    name: "Towel Doorway / Floor Rows",
    sets: 3,
    targetReps: 6,
    restSeconds: 75,
    formCue: "Pause one second with shoulder blades pinched at the top.",
  },
  "pull-ups": {
    exerciseId: "pull-floor-row",
    name: "Towel Doorway / Floor Rows",
    sets: 3,
    targetReps: 6,
    restSeconds: 75,
    formCue: "Strong horizontal pull; chest toward hands.",
  },
};

export function applyEquipmentToPlanDay(
  day: PlanDay,
  goal: ResolutionGoal,
  equipment: EquipmentOption,
): PlanDay {
  if (equipment !== "none") return day;
  if (goal !== "first_pullup" && goal !== "muscle_up") return day;

  const exercises = day.exercises.map((exercise) => {
    if (!BAR_PULL_IDS.has(exercise.exerciseId) && !NO_EQUIPMENT_SWAPS[exercise.exerciseId]) {
      return exercise;
    }
    const replacement = NO_EQUIPMENT_SWAPS[exercise.exerciseId];
    if (!replacement) return exercise;
    return swapExercise(exercise, replacement);
  });

  return { ...day, exercises };
}
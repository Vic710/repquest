import { ADAPTIVE_MODE_LABELS, type AdaptiveMode } from "@/lib/adaptive";
import {
  athleteLevelFromStartingPoint,
  dayOnePlanForDraft,
  planGoalFromPrimaryFocus,
  type OnboardingDraft,
} from "@/lib/onboardingFlow";
import { EQUIPMENT_LABELS } from "@/lib/userProfile";
import {
  generateResolutionPlan,
  GOAL_LABELS,
  LEVEL_LABELS,
  type PrescribedExercise,
} from "@/lib/workoutPlans";

export interface MatchedPlanPreview {
  planTitle: string;
  goalLabel: string;
  levelLabel: string;
  weeklyCadence: string;
  sessionMinutes: number;
  equipmentLabel: string;
  adaptiveLabel: string | null;
  dayOneFocusTitle: string;
  dayOneMinutes: number;
  previewExercises: PrescribedExercise[];
}

export function buildMatchedPlanPreview(draft: OnboardingDraft): MatchedPlanPreview {
  const level = athleteLevelFromStartingPoint(draft.startingPoint);
  const planGoal = planGoalFromPrimaryFocus(draft.primaryFocus);
  const plan = generateResolutionPlan(planGoal, level);
  const dayOne = dayOnePlanForDraft(draft);

  return {
    planTitle: plan.title,
    goalLabel: GOAL_LABELS[planGoal],
    levelLabel: LEVEL_LABELS[level],
    weeklyCadence: `${draft.weeklyDays} days / week`,
    sessionMinutes: draft.sessionMinutes,
    equipmentLabel: EQUIPMENT_LABELS[draft.equipment],
    adaptiveLabel:
      draft.adaptiveMode === "none"
        ? null
        : ADAPTIVE_MODE_LABELS[draft.adaptiveMode as AdaptiveMode],
    dayOneFocusTitle: dayOne.focusTitle,
    dayOneMinutes: dayOne.estimatedMinutes,
    previewExercises: dayOne.exercises.slice(0, 4),
  };
}

export function formatPrescriptionLine(exercise: PrescribedExercise): string {
  const prescription = exercise.targetHoldSeconds
    ? `${exercise.sets}×${exercise.targetHoldSeconds}s`
    : `${exercise.sets}×${exercise.targetReps ?? 0}`;
  return `${exercise.name} · ${prescription}`;
}
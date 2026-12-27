import { applyEquipmentToPlanDay } from "@/lib/planEquipment";
import type { EquipmentOption } from "@/lib/userProfile";
import {
  generateResolutionPlan,
  getDayWorkout,
  type AthleteLevel,
  type PlanDay,
  type ResolutionGoal,
} from "@/lib/workoutPlans";

export function resolvePlanDayForAthlete(
  goal: ResolutionGoal,
  level: AthleteLevel,
  dayNumber: number,
  equipment: EquipmentOption,
): PlanDay {
  const plan = generateResolutionPlan(goal, level);
  const raw = getDayWorkout(plan, dayNumber) ?? plan.days[0]!;
  return applyEquipmentToPlanDay(raw, goal, equipment);
}
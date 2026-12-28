import { resolvePlanDayForAthlete } from "@/lib/athletePlan";
import type { EquipmentOption, ResolutionGoal } from "@/lib/userProfile";
import { mapResolutionGoalToAthleteGoal } from "@/lib/userProfile";
import type { AthleteLevel, PlanDay, ResolutionGoal as PlanGoal } from "@/lib/workoutPlans";

function planGoalFromProfileGoal(goal: ResolutionGoal): PlanGoal {
  const athleteGoal = mapResolutionGoalToAthleteGoal(goal);
  return athleteGoal;
}

/** Zero-bar floor bodyweight default for `equipment: none` and sample workouts. */
export function zeroEquipmentStarterPlanDay(level: AthleteLevel = "beginner"): PlanDay {
  return resolvePlanDayForAthlete("daily_consistency", level, 1, "none");
}

export function resolveStarterPlanDay(
  equipment: EquipmentOption,
  profileGoal?: ResolutionGoal,
  level: AthleteLevel = "beginner",
): PlanDay {
  if (equipment === "none") {
    return zeroEquipmentStarterPlanDay(level);
  }
  if (profileGoal) {
    return resolvePlanDayForAthlete(
      planGoalFromProfileGoal(profileGoal),
      level,
      1,
      equipment,
    );
  }
  return resolvePlanDayForAthlete("first_pullup", level, 1, equipment);
}
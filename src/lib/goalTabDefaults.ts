import type { FormMovementId } from "@/lib/pose";
import type { AthleteGoal } from "@/lib/retention";
import type { ResolutionGoal } from "@/lib/userProfile";
import { isResolutionGoal } from "@/lib/userProfile";
import type { SkillTrack } from "@/lib/types";

export interface GoalTabDefaults {
  formMovementId: FormMovementId;
  /** Skill tree / web node id (e.g. pullup, pushup). */
  skillWebNodeId: string;
  /** KB skill id for selectedNodeId (e.g. pullup). */
  skillId: string;
  track: SkillTrack;
}

function normalizeAthleteGoal(value: unknown): AthleteGoal | null {
  if (
    value === "first_pullup" ||
    value === "muscle_up" ||
    value === "handstand" ||
    value === "daily_consistency"
  ) {
    return value;
  }
  return null;
}

/**
 * Default Form movement + Skills selection from onboarding goal / primary focus.
 */
export function resolveGoalTabDefaults(input: {
  resolutionGoal?: ResolutionGoal | string | null;
  athleteGoal?: AthleteGoal | string | null;
  primaryFocus?: string | null;
}): GoalTabDefaults {
  const resolution = isResolutionGoal(input.resolutionGoal) ? input.resolutionGoal : null;
  const athlete = normalizeAthleteGoal(input.athleteGoal);
  const focus = input.primaryFocus?.trim() ?? "";

  if (resolution === "50-pushups" && focus === "daily_consistency") {
    return {
      formMovementId: "squat",
      skillWebNodeId: "pushup",
      skillId: "pushup",
      track: "push",
    };
  }

  if (resolution === "50-pushups") {
    return {
      formMovementId: "push-up",
      skillWebNodeId: "pushup",
      skillId: "pushup",
      track: "push",
    };
  }

  if (resolution === "first-muscle-up" || athlete === "muscle_up" || focus === "muscle_up") {
    return {
      formMovementId: "pull-up",
      skillWebNodeId: "muscle-up",
      skillId: "muscle-up",
      track: "skills",
    };
  }

  if (resolution === "handstand-core" || athlete === "handstand" || focus === "skills_unlock") {
    return {
      formMovementId: "pike-push-up",
      skillWebNodeId: "wall-handstand",
      skillId: "wall-handstand",
      track: "skills",
    };
  }

  if (athlete === "daily_consistency" && !resolution) {
    return {
      formMovementId: "push-up",
      skillWebNodeId: "pushup",
      skillId: "pushup",
      track: "push",
    };
  }

  return {
    formMovementId: "pull-up",
    skillWebNodeId: "pullup",
    skillId: "pullup",
    track: "pull",
  };
}
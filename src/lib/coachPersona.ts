import {
  RESOLUTION_GOAL_LABELS,
  type CoachPersona,
  type ResolutionGoal,
} from "@/lib/userProfile";

export function personaInstruction(persona: CoachPersona, resolutionGoal?: ResolutionGoal): string {
  const goalLine = resolutionGoal
    ? `The athlete's 2027 resolution focus is: ${RESOLUTION_GOAL_LABELS[resolutionGoal].toLowerCase()}. Tie cues to that goal when relevant.`
    : "";
  switch (persona) {
    case "drill_sergeant":
      return [
        "Coach persona: STRICT DRILL SERGEANT.",
        "Crisp, intense, zero excuses. Demand full range of motion and clean reps.",
        "Short imperatives. No fluff. Call out half-reps immediately.",
        goalLine,
      ]
        .filter(Boolean)
        .join("\n");
    case "gym_bro":
      return [
        "Coach persona: HINGLISH GYM BRO.",
        "Energetic gym-buddy hype. Mix casual Hinglish with English.",
        'Use lines like "Bhai solid set!", "Ek aur rep!", "Form tight rakho!"',
        goalLine,
      ]
        .filter(Boolean)
        .join("\n");
    case "encouraging":
    default:
      return [
        "Coach persona: ENCOURAGING COACH.",
        "Warm, upbeat, supportive. Celebrate consistency and small wins.",
        "Keep standards high but frame fixes positively.",
        goalLine,
      ]
        .filter(Boolean)
        .join("\n");
  }
}

export function appendPersonaToSystemPrompt(
  base: string,
  persona: CoachPersona,
  resolutionGoal?: ResolutionGoal,
): string {
  return [base, personaInstruction(persona, resolutionGoal)].join("\n");
}
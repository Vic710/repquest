import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { LanguageCode } from "@/lib/types";

export const RECOVERY_SESSION_XP = 20;
export const RECOVERY_EXERCISE_ID = "recovery-mobility-flow";

export const SORE_MUSCLE_GROUPS = [
  "shoulders_wrists",
  "upper_back",
  "legs_feet",
] as const;

export type SoreMuscleGroup = (typeof SORE_MUSCLE_GROUPS)[number];

export const SORE_GROUP_LABELS: Record<SoreMuscleGroup, string> = {
  shoulders_wrists: "Shoulders / Wrists",
  upper_back: "Upper Back",
  legs_feet: "Legs / Feet",
};

export interface RecoveryMove {
  id: string;
  name: string;
  holdSeconds: number | null;
  reps: number;
  restSec: number;
  cue: string;
}

const FLOWS: Record<SoreMuscleGroup, RecoveryMove[]> = {
  shoulders_wrists: [
    {
      id: "wrist-circles",
      name: "Wrist Mobility Circles",
      holdSeconds: null,
      reps: 10,
      restSec: 20,
      cue: "Slow circles each direction — no loading.",
    },
    {
      id: "thoracic-opener",
      name: "Thoracic Openers",
      holdSeconds: null,
      reps: 8,
      restSec: 25,
      cue: "Reach long; breathe into the ribs.",
    },
    {
      id: "dead-hang-lite",
      name: "Dead Hang Decompression",
      holdSeconds: 20,
      reps: 0,
      restSec: 30,
      cue: "Soft shoulders; let gravity traction the spine.",
    },
    {
      id: "cat-cow",
      name: "Cat-Cow Flow",
      holdSeconds: null,
      reps: 8,
      restSec: 20,
      cue: "Move with breath; keep wrists happy.",
    },
    {
      id: "deep-squat-hold",
      name: "Deep Squat Hold",
      holdSeconds: 30,
      reps: 0,
      restSec: 0,
      cue: "Heels down if you can; hang out and breathe.",
    },
  ],
  upper_back: [
    {
      id: "cat-cow",
      name: "Cat-Cow Flow",
      holdSeconds: null,
      reps: 10,
      restSec: 20,
      cue: "Segment the spine; slow tempo.",
    },
    {
      id: "thoracic-opener",
      name: "Thoracic Openers",
      holdSeconds: null,
      reps: 10,
      restSec: 25,
      cue: "Open the chest without cranking the low back.",
    },
    {
      id: "dead-hang-lite",
      name: "Dead Hang Decompression",
      holdSeconds: 25,
      reps: 0,
      restSec: 30,
      cue: "Relax the lats; long exhale each breath.",
    },
    {
      id: "wrist-circles",
      name: "Wrist Mobility Circles",
      holdSeconds: null,
      reps: 8,
      restSec: 15,
      cue: "Light hands — prep for tomorrow.",
    },
    {
      id: "deep-squat-hold",
      name: "Deep Squat Hold",
      holdSeconds: 35,
      reps: 0,
      restSec: 0,
      cue: "Posterior chain off — hips open gently.",
    },
  ],
  legs_feet: [
    {
      id: "deep-squat-hold",
      name: "Deep Squat Hold",
      holdSeconds: 40,
      reps: 0,
      restSec: 25,
      cue: "Sit tall; ankles and hips — no jumping.",
    },
    {
      id: "cat-cow",
      name: "Cat-Cow Flow",
      holdSeconds: null,
      reps: 8,
      restSec: 20,
      cue: "Wake the spine without loading quads.",
    },
    {
      id: "thoracic-opener",
      name: "Thoracic Openers",
      holdSeconds: null,
      reps: 8,
      restSec: 25,
      cue: "Counter desk posture from the ribs up.",
    },
    {
      id: "dead-hang-lite",
      name: "Dead Hang Decompression",
      holdSeconds: 20,
      reps: 0,
      restSec: 30,
      cue: "Spine length; knees soft if needed.",
    },
    {
      id: "wrist-circles",
      name: "Wrist Mobility Circles",
      holdSeconds: null,
      reps: 8,
      restSec: 0,
      cue: "Finish loose — shake out the calves.",
    },
  ],
};

export function isSoreMuscleGroup(value: unknown): value is SoreMuscleGroup {
  return SORE_MUSCLE_GROUPS.includes(value as SoreMuscleGroup);
}

/** Picks the curated mobility flow for a sore region (avoiding heavy loading). */
export function selectRecoveryFlow(group: SoreMuscleGroup): RecoveryMove[] {
  return [...(FLOWS[group] ?? FLOWS.upper_back)];
}

export function recoveryCoachPrompt(group: SoreMuscleGroup, language: LanguageCode): string {
  const label = SORE_GROUP_LABELS[group];
  return `Recovery day — sore: ${label}. Give a 5-minute mobility-only flow (no heavy loading), JSON set log is not needed; respond as a doubt with tailored cues for thoracic, wrists, and breathing.`;
}

export function buildRecoverySession(
  group: SoreMuscleGroup,
  languageCode: LanguageCode,
): ActiveWorkoutSession {
  const moves = selectRecoveryFlow(group);
  return {
    title: `5-Min Recovery · ${SORE_GROUP_LABELS[group]}`,
    languageCode,
    logSource: "guided",
    exercises: moves.map((move) => ({
      id: move.id,
      name: move.name,
      targetSets: 1,
      targetReps: move.holdSeconds ? 0 : move.reps,
      targetHoldSeconds: move.holdSeconds,
      restSec: move.restSec,
      cue: move.cue,
    })),
  };
}
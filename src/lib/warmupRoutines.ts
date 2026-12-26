export type WarmupRoutineId = "push-wrist" | "pull-scapular" | "legs-core";

export interface WarmupMove {
  id: string;
  name: string;
  durationSec: number;
  cue: string;
  spokenCue: string;
}

export interface WarmupRoutine {
  id: WarmupRoutineId;
  title: string;
  focus: string;
  moves: WarmupMove[];
}

export const WARMUP_ROUTINES: WarmupRoutine[] = [
  {
    id: "push-wrist",
    title: "Push & Wrist Prep",
    focus: "Wrists, scapulae, and shoulders before pressing.",
    moves: [
      {
        id: "wrist-circles",
        name: "Wrist circles",
        durationSec: 40,
        cue: "Stack the wrists, circle slowly both ways, and keep the fingers long.",
        spokenCue: "Wrist circles. Slow both ways, fingers long.",
      },
      {
        id: "tabletop-leans",
        name: "Tabletop leans",
        durationSec: 45,
        cue: "Hands under shoulders, rock forward until you feel a mild wrist stretch, then ease back.",
        spokenCue: "Tabletop leans. Rock forward, then ease back. No pain.",
      },
      {
        id: "scapular-push-ups",
        name: "Scapular push-ups",
        durationSec: 50,
        cue: "High plank, elbows locked, pinch and spread the shoulder blades without bending the arms.",
        spokenCue: "Scapular push-ups. Arms straight, pinch then spread the shoulder blades.",
      },
      {
        id: "shoulder-dislocates",
        name: "Shoulder dislocates",
        durationSec: 45,
        cue: "Hold a towel wide, keep ribs down, and pass it overhead only as far as the shoulders stay packed.",
        spokenCue: "Shoulder dislocates with a towel. Wide grip, ribs down, stay packed.",
      },
    ],
  },
  {
    id: "pull-scapular",
    title: "Pull & Scapular Prep",
    focus: "Grip, scapular control, and thoracic rotation before pulling.",
    moves: [
      {
        id: "dead-hang",
        name: "Dead hang",
        durationSec: 40,
        cue: "Hang tall, ribs down, shoulders active but not shrugged into the ears.",
        spokenCue: "Dead hang. Tall body, ribs down, shoulders active.",
      },
      {
        id: "scapular-pull-ups",
        name: "Scapular pull-ups",
        durationSec: 50,
        cue: "From a hang, pull the shoulder blades down and together, then lower with control. Elbows stay long.",
        spokenCue: "Scapular pull-ups. Depress the blades, elbows long, lower slow.",
      },
      {
        id: "pull-aparts",
        name: "Band or towel pull-aparts",
        durationSec: 45,
        cue: "Arms long at chest height, pull the band or towel apart and squeeze the mid-back.",
        spokenCue: "Pull-aparts. Arms long, squeeze the mid-back.",
      },
      {
        id: "thoracic-rotations",
        name: "Thoracic rotations",
        durationSec: 45,
        cue: "Quadruped, hand behind the head, rotate the upper back open, then return without dumping the hips.",
        spokenCue: "Thoracic rotations. Open the upper back, hips stay quiet.",
      },
    ],
  },
  {
    id: "legs-core",
    title: "Legs & Core Mobility",
    focus: "Hips, ankles, and trunk stiffness before squats and hollow work.",
    moves: [
      {
        id: "hip-circles",
        name: "Hip circles",
        durationSec: 40,
        cue: "Stand tall, circle each hip slowly, and keep the standing knee soft.",
        spokenCue: "Hip circles. Slow and tall, knee soft.",
      },
      {
        id: "deep-squat-pry",
        name: "Deep squat pry",
        durationSec: 50,
        cue: "Sit into a deep squat, elbows inside the knees, pry gently and keep the heels heavy.",
        spokenCue: "Deep squat pry. Heels heavy, elbows inside the knees.",
      },
      {
        id: "worlds-greatest-stretch",
        name: "World's greatest stretch",
        durationSec: 50,
        cue: "Long lunge, back knee down if needed, rotate the inside arm to the sky and breathe.",
        spokenCue: "World's greatest stretch. Long lunge, rotate to the sky.",
      },
      {
        id: "hollow-body",
        name: "Hollow body activation",
        durationSec: 40,
        cue: "Press the low back down, reach long, and keep the ribs from flaring.",
        spokenCue: "Hollow body. Low back down, ribs quiet, reach long.",
      },
    ],
  },
];

export function getWarmupRoutine(id: WarmupRoutineId): WarmupRoutine {
  return WARMUP_ROUTINES.find((routine) => routine.id === id) ?? WARMUP_ROUTINES[0];
}

export function routineDurationSec(routine: WarmupRoutine): number {
  return routine.moves.reduce((sum, move) => sum + move.durationSec, 0);
}

export function flattenWarmupMoves(routine: WarmupRoutine): Array<
  WarmupMove & { routineId: WarmupRoutineId; index: number }
> {
  return routine.moves.map((move, index) => ({
    ...move,
    routineId: routine.id,
    index,
  }));
}

export function nextMove(
  routine: WarmupRoutine,
  currentIndex: number,
): WarmupMove | null {
  return routine.moves[currentIndex + 1] ?? null;
}

export function clampMoveIndex(routine: WarmupRoutine, index: number): number {
  if (routine.moves.length === 0) {
    return 0;
  }
  return Math.max(0, Math.min(routine.moves.length - 1, Math.round(index)));
}

export function progressRatio(elapsedSec: number, durationSec: number): number {
  if (!Number.isFinite(elapsedSec) || !Number.isFinite(durationSec) || durationSec <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, elapsedSec / durationSec));
}

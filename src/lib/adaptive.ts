import type { PrescribedExercise } from "@/lib/workoutPlans";

export const ADAPTIVE_MODES = [
  "none",
  "wheelchair-seated",
  "lower-limb",
  "wrist-friendly",
  "upper-limb",
  "joint-safe",
] as const;

export type AdaptiveMode = (typeof ADAPTIVE_MODES)[number];

export const ADAPTIVE_MODE_LABELS: Record<AdaptiveMode, string> = {
  none: "Standard",
  "wheelchair-seated": "Wheelchair / Seated",
  "lower-limb": "Lower-limb limitation",
  "wrist-friendly": "Wrist / hand-friendly",
  "upper-limb": "Upper-limb / one-arm",
  "joint-safe": "Low-impact / joint-friendly",
};

export const ADAPTIVE_MODE_SHORT: Record<AdaptiveMode, string> = {
  none: "Standard",
  "wheelchair-seated": "Seated",
  "lower-limb": "Lower-limb",
  "wrist-friendly": "Wrist-friendly",
  "upper-limb": "Upper-limb",
  "joint-safe": "Joint-safe",
};

export function isAdaptiveMode(value: unknown): value is AdaptiveMode {
  return typeof value === "string" && (ADAPTIVE_MODES as readonly string[]).includes(value);
}

type ExerciseSwap = Pick<PrescribedExercise, "exerciseId" | "name" | "formCue">;

function matchId(id: string, patterns: string[]): boolean {
  return patterns.some((p) => id === p || id.startsWith(`${p}-`) || id.includes(p));
}

const SEATED_PRESS: ExerciseSwap = {
  exerciseId: "adapt-seated-press",
  name: "Seated Band / Towel Overhead Press",
  formCue: "Sit tall, brace the core, and press overhead without arching the lower back.",
};

const SEATED_ROW: ExerciseSwap = {
  exerciseId: "adapt-seated-row",
  name: "Seated Banded Row",
  formCue: "Anchor the band at chest height; pull elbows back and squeeze the shoulder blades.",
};

const CHAIR_PUSH: ExerciseSwap = {
  exerciseId: "adapt-chair-push-up",
  name: "Chair / Counter Push-Up",
  formCue: "Hands on a sturdy surface; straight line from shoulders to knees or hips.",
};

const WALL_PUSH: ExerciseSwap = {
  exerciseId: "adapt-wall-push-up",
  name: "Wall Push-Up",
  formCue: "Walk feet back until the body is angled; lower the chest with a quiet brace.",
};

const FOREARM_PLANK: ExerciseSwap = {
  exerciseId: "adapt-forearm-plank",
  name: "Forearm Plank",
  formCue: "Elbows under shoulders; ribs down and glutes on — no wrist extension load.",
};

const SEATED_CORE: ExerciseSwap = {
  exerciseId: "adapt-seated-core",
  name: "Seated Hollow Hold",
  formCue: "Sit on the edge of the seat, lean back slightly, and brace without gripping handles.",
};

const SEATED_CARDIO: ExerciseSwap = {
  exerciseId: "adapt-seated-cardio",
  name: "Seated Punches / March",
  formCue: "Quick controlled punches or marches — keep breathing steady for 30–45 seconds.",
};

const BAND_PULL_APART: ExerciseSwap = {
  exerciseId: "adapt-band-pull-apart",
  name: "Band Pull-Aparts",
  formCue: "Arms long; pull the band to the chest with shoulders down and neck relaxed.",
};

const SCAP_RETRACT: ExerciseSwap = {
  exerciseId: "adapt-scap-retract",
  name: "Scapular Retractions",
  formCue: "Pinch shoulder blades together without shrugging; hold one second each rep.",
};

const SLOW_TEMPO_SQUAT_SEATED: ExerciseSwap = {
  exerciseId: "adapt-sit-to-stand-assisted",
  name: "Assisted Sit-to-Stand",
  formCue: "Use armrests lightly; drive through the feet with a slow 3-second rise when safe.",
};

const SINGLE_LEG_BOX: ExerciseSwap = {
  exerciseId: "adapt-single-leg-box",
  name: "Supported Split Squat (Short Range)",
  formCue: "Light hand support on a wall; drop only to pain-free depth with a slow tempo.",
};

function swapForMode(id: string, mode: AdaptiveMode): ExerciseSwap | null {
  if (mode === "none") return null;

  const legs = matchId(id, ["legs-", "mob-hip", "skills-frog"]);
  const jumps = id.includes("jump");
  const hangs = matchId(id, ["pull-dead-hang", "pull-ups", "pull-negatives", "pull-archer", "pull-high", "pull-scapular", "pull-band-assist"]);
  const dips = matchId(id, ["push-dips", "push-straight-bar-dip"]);
  const floorPush = matchId(id, ["push-standard", "push-diamond", "push-archer", "push-pseudo", "push-incline", "push-scap"]);
  const floorPlank = matchId(id, ["core-plank", "core-hollow"]);
  const handstand = matchId(id, ["skills-wall-hs", "skills-free-hs", "skills-hs-", "skills-pike", "skills-handstand"]);
  const lsit = matchId(id, ["core-lsit", "skills-lsit"]);
  const mu = matchId(id, ["skills-muscle-up", "skills-mu-transition"]);
  const hangingCore = matchId(id, ["core-knee-raise", "core-leg"]);
  const worldsGreatest = id === "mob-worlds-greatest";

  if (mode === "wheelchair-seated") {
    if (legs || jumps || worldsGreatest) return SEATED_CARDIO;
    if (hangs || dips || mu) return SEATED_ROW;
    if (floorPush) return CHAIR_PUSH;
    if (floorPlank || lsit) return SEATED_CORE;
    if (handstand) return SEATED_PRESS;
    if (hangingCore) return SEATED_CORE;
    if (id === "mob-cat-cow") return SEATED_CORE;
    return null;
  }

  if (mode === "lower-limb") {
    if (legs || jumps || worldsGreatest) return SEATED_ROW;
    if (hangs) return SEATED_ROW;
    if (floorPlank) return SEATED_CORE;
    if (floorPush) return WALL_PUSH;
    if (dips) return SEATED_PRESS;
    return null;
  }

  if (mode === "wrist-friendly") {
    if (floorPush) return WALL_PUSH;
    if (floorPlank) return FOREARM_PLANK;
    if (handstand || lsit || dips) return BAND_PULL_APART;
    if (id === "push-scap") return SCAP_RETRACT;
    return null;
  }

  if (mode === "upper-limb") {
    if (hangs || mu || dips) return SLOW_TEMPO_SQUAT_SEATED;
    if (matchId(id, ["push-archer", "pull-archer"])) return SINGLE_LEG_BOX;
    if (floorPush) return SINGLE_LEG_BOX;
    if (handstand) return SEATED_CORE;
    return null;
  }

  if (mode === "joint-safe") {
    if (jumps) return SEATED_CARDIO;
    if (legs) return SLOW_TEMPO_SQUAT_SEATED;
    if (mu) return SEATED_ROW;
    if (hangs) return SEATED_ROW;
    if (floorPush) return WALL_PUSH;
    if (floorPlank) return FOREARM_PLANK;
    return null;
  }

  return null;
}

export function adaptPlanExercises(
  exercises: PrescribedExercise[],
  adaptiveMode: AdaptiveMode,
): PrescribedExercise[] {
  if (adaptiveMode === "none") return exercises;
  return exercises.map((exercise) => {
    const swap = swapForMode(exercise.exerciseId, adaptiveMode);
    if (!swap) return exercise;
    return {
      ...exercise,
      exerciseId: swap.exerciseId,
      name: swap.name,
      formCue: swap.formCue,
      adapted: true,
    };
  });
}

export function adaptiveCoachingPrompt(adaptiveMode: AdaptiveMode): string {
  if (adaptiveMode === "none") return "";

  const lines: Record<Exclude<AdaptiveMode, "none">, string> = {
    "wheelchair-seated":
      "Athlete uses wheelchair/seated-only training: recommend 100% seated or supported options — chair push-ups, seated rows/presses, scapular work, seated core. Never prescribe standing leg drills, floor planks, hanging, jumping, or walking warm-ups.",
    "lower-limb":
      "Athlete has lower-limb limitations: no standing leg loading, lunges, pistols, jumps, or long walks. Favor seated upper-body push/pull, supported core, and band work with clear pain-free ranges.",
    "wrist-friendly":
      "Athlete needs wrist/hand-friendly options: no flat-palm floor loading. Prefer wall push-ups, forearm planks, knuckle/parallettes angles, band pull-aparts, and scapular drills. Avoid long handstands, dips on palms, and deep wrist extension.",
    "upper-limb":
      "Athlete has upper-limb or single-arm constraints: emphasize supported lower-body strength (sit-to-stand, supported split squats), single-arm or band-assisted pulls, and core stability. Avoid maximal bar hangs and bilateral dip volume.",
    "joint-safe":
      "Athlete needs low-impact, joint-friendly training: no plyometrics or jumps. Use slow tempos, partial ranges, wall or chair regressions, and mobility without ballistic end ranges.",
  };

  return [
    `Accessibility mode active: ${ADAPTIVE_MODE_LABELS[adaptiveMode]}.`,
    lines[adaptiveMode],
    "Never recommend exercises that violate these constraints; offer the safest regression first.",
  ].join(" ");
}
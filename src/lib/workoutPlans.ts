export const RESOLUTION_GOALS = [
  "first_pullup",
  "muscle_up",
  "handstand",
  "daily_consistency",
] as const;

export type ResolutionGoal = (typeof RESOLUTION_GOALS)[number];

export const ATHLETE_LEVELS = ["beginner", "intermediate", "advanced"] as const;

export type AthleteLevel = (typeof ATHLETE_LEVELS)[number];

export const GOAL_LABELS: Record<ResolutionGoal, string> = {
  first_pullup: "First Strict Pull-Up",
  muscle_up: "Clean Muscle-Up",
  handstand: "30s Freestanding Handstand",
  daily_consistency: "Daily Calisthenics Habit",
};

export const LEVEL_LABELS: Record<AthleteLevel, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export type DayKind = "training" | "recovery";

export interface PrescribedExercise {
  exerciseId: string;
  name: string;
  sets: number;
  targetReps?: number;
  targetHoldSeconds?: number;
  restSeconds: number;
  formCue: string;
  /** True when swapped by adaptive training engine. */
  adapted?: boolean;
}

export interface PlanDay {
  dayNumber: number;
  kind: DayKind;
  focusTitle: string;
  estimatedMinutes: number;
  warmupCue: string;
  exercises: PrescribedExercise[];
}

export interface ResolutionPlan {
  id: string;
  goal: ResolutionGoal;
  level: AthleteLevel;
  title: string;
  goalLabel: string;
  levelLabel: string;
  days: PlanDay[];
}

export interface PlanCompletionStats {
  totalDays: number;
  completedCount: number;
  remainingCount: number;
  completionPercent: number;
  currentStreak: number;
  longestStreak: number;
  nextIncompleteDay: number | null;
  trainingDaysCompleted: number;
  recoveryDaysCompleted: number;
  completedDays: number[];
}

interface ExerciseTemplate {
  exerciseId: string;
  name: string;
  kind: "reps" | "hold";
  baseSets: number;
  baseTarget: number;
  restSeconds: number;
  formCue: string;
}

interface DayBlueprint {
  focusTitle: string;
  warmupCue: string;
  exercises: ExerciseTemplate[];
}

const LEVEL_INDEX: Record<AthleteLevel, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

const RECOVERY_DAYS = new Set([4, 7, 11, 14, 18, 21, 25, 28]);

export function isResolutionGoal(value: string): value is ResolutionGoal {
  return (RESOLUTION_GOALS as readonly string[]).includes(value);
}

export function isAthleteLevel(value: string): value is AthleteLevel {
  return (ATHLETE_LEVELS as readonly string[]).includes(value);
}

export function isRecoveryDay(dayNumber: number): boolean {
  return RECOVERY_DAYS.has(dayNumber);
}

function weekIndex(dayNumber: number): number {
  return Math.min(3, Math.floor((dayNumber - 1) / 7));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function scaleExercise(
  template: ExerciseTemplate,
  level: AthleteLevel,
  dayNumber: number,
  recovery: boolean,
): PrescribedExercise {
  const week = weekIndex(dayNumber);
  const levelBoost = LEVEL_INDEX[level];
  const sets = recovery
    ? clamp(template.baseSets, 2, 3)
    : clamp(template.baseSets + (week >= 2 ? 1 : 0) + (level === "advanced" && week >= 3 ? 1 : 0), 2, 5);

  const target = recovery
    ? template.baseTarget
    : template.kind === "hold"
      ? template.baseTarget + week * 5 + levelBoost * 5
      : template.baseTarget + week + levelBoost;

  const restSeconds = recovery
    ? Math.max(30, template.restSeconds - 15)
    : Math.max(45, template.restSeconds - levelBoost * 10 - (week >= 3 ? 5 : 0));

  const exercise: PrescribedExercise = {
    exerciseId: template.exerciseId,
    name: template.name,
    sets,
    restSeconds,
    formCue: template.formCue,
  };

  if (template.kind === "hold") {
    exercise.targetHoldSeconds = target;
  } else {
    exercise.targetReps = target;
  }

  return exercise;
}

function estimateMinutes(exercises: PrescribedExercise[], recovery: boolean): number {
  const work = exercises.reduce((sum, exercise) => {
    const perSet = exercise.targetHoldSeconds
      ? exercise.targetHoldSeconds + exercise.restSeconds
      : (exercise.targetReps ?? 8) * 3 + exercise.restSeconds;
    return sum + exercise.sets * perSet;
  }, 0);
  const minutes = Math.round(work / 60) + (recovery ? 6 : 8);
  return clamp(minutes, recovery ? 12 : 18, recovery ? 28 : 55);
}

function reps(
  exerciseId: string,
  name: string,
  baseSets: number,
  baseTarget: number,
  restSeconds: number,
  formCue: string,
): ExerciseTemplate {
  return { exerciseId, name, kind: "reps", baseSets, baseTarget, restSeconds, formCue };
}

function hold(
  exerciseId: string,
  name: string,
  baseSets: number,
  baseTarget: number,
  restSeconds: number,
  formCue: string,
): ExerciseTemplate {
  return { exerciseId, name, kind: "hold", baseSets, baseTarget, restSeconds, formCue };
}

function recoveryBlueprint(goal: ResolutionGoal): DayBlueprint {
  const shared: ExerciseTemplate[] = [
    hold("mob-cat-cow", "Cat-Cow Flow", 2, 20, 25, "Move one vertebra at a time and keep the breath quiet."),
    hold("mob-worlds-greatest", "World's Greatest Stretch", 2, 20, 25, "Drop the back knee, rotate the chest open, and keep the front heel down."),
    hold("core-plank", "Easy Hollow Plank", 2, 15, 30, "Ribs down, glutes on, breathe behind the brace."),
    reps("mob-scap-circles", "Scapular Circles", 2, 6, 25, "Slow circles; keep the neck long and the jaw unclenched."),
  ];

  if (goal === "handstand") {
    shared[2] = hold(
      "skills-frog",
      "Frog Stand Lean",
      2,
      12,
      30,
      "Lean until the toes get light, then press the floor away with the fingers.",
    );
  }
  if (goal === "first_pullup" || goal === "muscle_up") {
    shared[3] = hold(
      "pull-dead-hang",
      "Relaxed Dead Hang",
      2,
      15,
      30,
      "Hang long, breathe, and let the shoulders gently elevate without pain.",
    );
  }

  return {
    focusTitle: "Active Recovery & Mobility",
    warmupCue: "Walk for two minutes, then circle the wrists, shoulders, and hips until the joints feel warm.",
    exercises: shared,
  };
}

function pullupBlueprint(level: AthleteLevel, dayNumber: number): DayBlueprint {
  const phase = weekIndex(dayNumber);
  if (level === "beginner") {
    return {
      focusTitle: phase < 2 ? "Hang Strength & Scap Control" : "Negative Pull-Up Builder",
      warmupCue: "Dead hang 10s easy, then 8 scapular shrugs before the first working set.",
      exercises: [
        hold("pull-dead-hang", "Active Dead Hang", 3, 15, 60, "Pack the shoulders down and keep the ribs from flaring."),
        reps("pull-scapular", "Scapular Pull-Ups", 3, 6, 60, "Straight arms; pull the shoulder blades down and together."),
        reps("pull-australian", "Australian Rows", 3, 6, 75, "Body in one line; pull the chest to the bar."),
        phase >= 2
          ? reps("pull-negatives", "Negative Pull-Ups", 3, 3, 90, "Jump to the top, then lower for a slow 3–5 seconds.")
          : reps("pull-band-assist", "Band-Assisted Pull-Ups", 3, 4, 90, "Full hang to chin over bar; no kicking."),
      ],
    };
  }
  if (level === "intermediate") {
    return {
      focusTitle: phase < 2 ? "Pull-Up Volume Base" : "Strict Pull-Up Practice",
      warmupCue: "Band pull-aparts and 5 slow scapular pull-ups before loading the bar.",
      exercises: [
        reps("pull-scapular", "Scapular Pull-Ups", 3, 8, 50, "Pause one second at the packed-shoulder top."),
        reps("pull-negatives", "Negative Pull-Ups", 3, 4, 80, "Own every inch of the lower; reset fully at the bottom."),
        reps("pull-ups", "Strict Pull-Ups", 3, 3, 90, "Dead hang, chin clears the bar, no kip."),
        hold("core-hollow", "Hollow Body Hold", 3, 20, 45, "Low back glued down; shoulders and legs hover."),
      ],
    };
  }
  return {
    focusTitle: phase < 2 ? "Strict Pull-Up Density" : "Pull-Up Strength Peak",
    warmupCue: "Easy hang, 6 scap pulls, then one rehearsal pull-up at half speed.",
    exercises: [
      reps("pull-ups", "Strict Pull-Ups", 4, 5, 75, "Full hang, packed shoulders, chin over the bar."),
      reps("pull-archer", "Archer Pull-Up Negatives", 3, 3, 90, "Shift toward one arm and lower under control."),
      reps("core-knee-raise", "Hanging Knee Raises", 3, 8, 60, "Curl the pelvis; no swing."),
      hold("core-hollow", "Hollow Body Hold", 3, 25, 45, "Keep the ribs down while the limbs stay long."),
    ],
  };
}

function muscleUpBlueprint(level: AthleteLevel, dayNumber: number): DayBlueprint {
  const phase = weekIndex(dayNumber);
  if (level === "beginner") {
    return {
      focusTitle: phase < 2 ? "Pull + Dip Foundations" : "High Pull & Support Strength",
      warmupCue: "Wrist circles, support hold 10s, and 5 easy rows before the first set.",
      exercises: [
        reps("pull-ups", "Strict Pull-Ups", 3, 4, 80, "Pull the elbows to the ribs and finish tall."),
        reps("push-dips", "Bench or Bar Dips", 3, 6, 75, "Shoulders stay down; lock out without shrugging."),
        hold("skills-support-hold", "Support Hold", 3, 12, 60, "Depress the shoulders and squeeze the glutes."),
        reps("skills-mu-transition", "Jumping Transitions", 3, 3, 90, "Jump, turn the wrists, and sit the chest over the bar."),
      ],
    };
  }
  if (level === "intermediate") {
    return {
      focusTitle: phase < 2 ? "Explosive Pull Power" : "Muscle-Up Transition Practice",
      warmupCue: "False-grip hang 10s, then 4 high pull-ups at an easy pace.",
      exercises: [
        reps("pull-high", "High Pull-Ups", 4, 3, 90, "Pull the bar toward the lower chest, not just the chin."),
        reps("push-straight-bar-dip", "Straight-Bar Dips", 3, 5, 80, "Lean slightly forward and press to a hard lockout."),
        reps("skills-mu-transition", "Banded Muscle-Up Transitions", 3, 3, 100, "Turn the wrists as the sternum clears the bar."),
        hold("core-hollow", "Hollow Body Hold", 3, 20, 45, "Keep a tight hollow so the kip stays quiet."),
      ],
    };
  }
  return {
    focusTitle: phase < 2 ? "Muscle-Up Strength" : "Clean Muscle-Up Attempts",
    warmupCue: "False grip, two easy pull-ups, and one slow dip before working sets.",
    exercises: [
      reps("skills-muscle-up", "Bar Muscle-Up Attempts", 4, 2, 120, "Pull high, turnover fast, lock out the dip."),
      reps("pull-high", "Chest-to-Bar Pull-Ups", 3, 4, 90, "Drive the elbows down and keep the bar path close."),
      reps("push-dips", "Straight-Bar Dips", 3, 6, 75, "Full depth, then a quiet lockout."),
      hold("skills-support-hold", "Support Hold", 3, 20, 50, "Own the top position before the next attempt."),
    ],
  };
}

function handstandBlueprint(level: AthleteLevel, dayNumber: number): DayBlueprint {
  const phase = weekIndex(dayNumber);
  if (level === "beginner") {
    return {
      focusTitle: phase < 2 ? "Wrist Prep & Wall Line" : "Wall Handstand Endurance",
      warmupCue: "Wrist rocks, scapular push-ups, and a 20s pike hold before going inverted.",
      exercises: [
        hold("skills-pike-hold", "Pike Hold", 3, 20, 45, "Hips stacked over shoulders; push the floor away."),
        reps("push-scap", "Scapular Push-Ups", 3, 8, 45, "Straight arms; protract at the top without shrugging the ears."),
        hold("skills-wall-hs", "Wall Handstand", 3, 15, 75, "Chest to wall, ribs in, look between the hands."),
        hold("core-hollow", "Hollow Body Hold", 3, 20, 40, "This is the same line you want upside down."),
      ],
    };
  }
  if (level === "intermediate") {
    return {
      focusTitle: phase < 2 ? "Chest-to-Wall Control" : "Kick-Up & Balance Entries",
      warmupCue: "Open the shoulders in a doorway stretch, then two easy wall walks.",
      exercises: [
        hold("skills-wall-hs", "Chest-to-Wall Handstand", 4, 20, 70, "Squeeze glutes and keep the ribs from flaring."),
        reps("skills-hs-kick", "Kick-Up Practice", 4, 4, 60, "Quiet bottom leg; bail with a cartwheel if you overshoot."),
        hold("skills-free-hs", "Freestanding Handstand Attempts", 4, 5, 75, "Balance with the fingers and a small shoulder shift."),
        hold("core-hollow", "Hollow Body Hold", 3, 25, 40, "Keep the low back heavy on the floor."),
      ],
    };
  }
  return {
    focusTitle: phase < 2 ? "Freestanding Line Density" : "30s Handstand Peak",
    warmupCue: "Wrist prep, 20s wall hold, then one rehearsal kick-up.",
    exercises: [
      hold("skills-free-hs", "Freestanding Handstand", 5, 10, 80, "Stack wrists, shoulders, and hips; breathe while inverted."),
      hold("skills-wall-hs", "Wall Handstand Endurance", 3, 30, 70, "Open shoulders, ribs in, toes light on the wall."),
      reps("skills-hs-shoulder-tap", "Wall Shoulder Taps", 3, 6, 60, "Shift slowly; keep the hips from swinging."),
      hold("core-hollow", "Hollow Body Hold", 3, 30, 40, "Own the hollow line before the next inversion."),
    ],
  };
}

function consistencyBlueprint(level: AthleteLevel, dayNumber: number): DayBlueprint {
  const phase = weekIndex(dayNumber);
  const cycle = (dayNumber - 1) % 3;
  const titles = ["Full-Body Strength", "Push-Pull Balance", "Legs, Core & Engine"];
  if (level === "beginner") {
    const sessions: ExerciseTemplate[][] = [
      [
        reps("legs-squat", "Air Squats", 3, 10, 50, "Sit between the heels and keep the chest tall."),
        reps("push-incline", "Incline Push-Ups", 3, 8, 50, "Body in one line; chest to the bench."),
        reps("pull-australian", "Australian Rows", 3, 6, 60, "Squeeze the shoulder blades at the top."),
        hold("core-plank", "Plank", 3, 20, 40, "Ribs down, glutes on, quiet breath."),
      ],
      [
        reps("push-standard", "Knee or Full Push-Ups", 3, 6, 55, "Elbows about 45 degrees; lock out without sagging."),
        hold("pull-dead-hang", "Dead Hang", 3, 15, 50, "Relax the grip just enough to stay safe and breathe."),
        reps("legs-split", "Split Squats", 3, 6, 50, "Front heel down; drop the back knee under control."),
        hold("core-hollow", "Tucked Hollow Hold", 3, 15, 40, "Low back stays heavy on the floor."),
      ],
      [
        reps("legs-squat", "Tempo Air Squats", 3, 8, 50, "Three seconds down, one second up."),
        reps("push-incline", "Incline Push-Ups", 3, 8, 50, "Full range; no hip pike."),
        reps("core-knee-raise", "Lying Reverse Crunches", 3, 8, 40, "Curl the pelvis; do not swing the legs."),
        hold("mob-hip-flexor", "Half-Kneeling Hip Flexor Stretch", 2, 30, 25, "Tuck the pelvis and breathe into the front of the hip."),
      ],
    ];
    return {
      focusTitle: `${titles[cycle]} · Habit Builder`,
      warmupCue: "March in place, 8 arm circles, and 8 bodyweight squats before the first set.",
      exercises: sessions[cycle],
    };
  }
  if (level === "intermediate") {
    const sessions: ExerciseTemplate[][] = [
      [
        reps("legs-squat", "Air Squats", 3, 15, 45, "Hit depth without the heels lifting."),
        reps("push-standard", "Push-Ups", 3, 10, 55, "Chest to floor, body rigid."),
        reps("pull-australian", "Australian Rows", 3, 8, 55, "Pause with the chest at the bar."),
        hold("core-plank", "Hollow Plank", 3, 30, 40, "Squeeze glutes and quads."),
      ],
      [
        reps("pull-ups", "Pull-Ups or Negatives", 3, 4, 80, "Full hang; chin over the bar or a slow lower."),
        reps("push-dips", "Dips", 3, 8, 70, "Shoulders down; lock out tall."),
        reps("legs-bulgarian", "Bulgarian Split Squats", 3, 8, 60, "Stay tall and drive through the front heel."),
        hold("core-hollow", "Hollow Body Hold", 3, 25, 40, "Limbs hover; low back stays down."),
      ],
      [
        reps("legs-squat", "Jump Squats", 3, 8, 55, "Land softly and reset before the next rep."),
        reps("push-diamond", "Diamond Push-Ups", 3, 6, 60, "Hands under the sternum; elbows track back."),
        reps("core-knee-raise", "Hanging Knee Raises", 3, 8, 50, "No swing; curl the pelvis."),
        hold("skills-wall-hs", "Wall Handstand or Pike Hold", 3, 15, 60, "Push tall through the shoulders."),
      ],
    ];
    return {
      focusTitle: `${titles[cycle]} · Daily Practice`,
      warmupCue: "Two minutes of easy movement, then one rehearsal set of the first exercise.",
      exercises: sessions[cycle],
    };
  }
  const sessions: ExerciseTemplate[][] = [
    [
      reps("legs-pistol", "Assisted Pistol Squats", 3, 5, 70, "Sit to full depth with a tall chest."),
      reps("push-archer", "Archer Push-Ups", 3, 5, 70, "Shift onto one arm and keep the hips square."),
      reps("pull-ups", "Strict Pull-Ups", 4, 6, 75, "Dead hang to chin over bar, no kip."),
      hold("core-lsit", "Tuck or Full L-Sit", 3, 12, 50, "Depress the shoulders and lock the elbows."),
    ],
    [
      reps("pull-archer", "Archer Pull-Ups", 3, 3, 90, "Pull toward one hand and lower with control."),
      reps("push-dips", "Dips", 4, 8, 70, "Full depth and a hard lockout."),
      reps("legs-bulgarian", "Bulgarian Split Squats", 3, 10, 55, "Drive up without the torso collapsing."),
      hold("core-hollow", "Hollow Body Hold", 3, 30, 40, "Keep the ribs sealed down."),
    ],
    [
      reps("legs-squat", "Jump Squats", 4, 8, 50, "Quiet landings; reset the brace."),
      reps("push-pseudo-planche", "Pseudo Planche Push-Ups", 3, 6, 70, "Lean the shoulders past the wrists."),
      reps("core-knee-raise", "Hanging Leg Raises", 3, 8, 55, "Straight legs; no kip."),
      hold("skills-free-hs", "Handstand Practice", 4, 8, 70, "Kick up quietly and breathe while inverted."),
    ],
  ];
  return {
    focusTitle: `${titles[cycle]} · Advanced Habit${phase >= 3 ? " Peak" : ""}`,
    warmupCue: "Pulse raiser, joint circles, then one easy set of the opening lift.",
    exercises: sessions[cycle],
  };
}

function trainingBlueprint(goal: ResolutionGoal, level: AthleteLevel, dayNumber: number): DayBlueprint {
  switch (goal) {
    case "first_pullup":
      return pullupBlueprint(level, dayNumber);
    case "muscle_up":
      return muscleUpBlueprint(level, dayNumber);
    case "handstand":
      return handstandBlueprint(level, dayNumber);
    case "daily_consistency":
      return consistencyBlueprint(level, dayNumber);
  }
}

function buildDay(goal: ResolutionGoal, level: AthleteLevel, dayNumber: number): PlanDay {
  const recovery = isRecoveryDay(dayNumber);
  const blueprint = recovery ? recoveryBlueprint(goal) : trainingBlueprint(goal, level, dayNumber);
  const exercises = blueprint.exercises.slice(0, 4).map((template) =>
    scaleExercise(template, level, dayNumber, recovery),
  );

  return {
    dayNumber,
    kind: recovery ? "recovery" : "training",
    focusTitle: recovery ? blueprint.focusTitle : `${blueprint.focusTitle} · Day ${dayNumber}`,
    estimatedMinutes: estimateMinutes(exercises, recovery),
    warmupCue: blueprint.warmupCue,
    exercises,
  };
}

export function generateResolutionPlan(goal: ResolutionGoal, level: AthleteLevel): ResolutionPlan {
  const days = Array.from({ length: 30 }, (_, index) => buildDay(goal, level, index + 1));
  return {
    id: `${goal}-${level}-30`,
    goal,
    level,
    title: `30-Day ${GOAL_LABELS[goal]} Plan`,
    goalLabel: GOAL_LABELS[goal],
    levelLabel: LEVEL_LABELS[level],
    days,
  };
}

export function getDayWorkout(plan: ResolutionPlan, dayNumber: number): PlanDay | null {
  if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 30) {
    return null;
  }
  return plan.days.find((day) => day.dayNumber === dayNumber) ?? null;
}

function uniqueValidDays(completedDays: number[]): number[] {
  return [...new Set(completedDays.filter((day) => Number.isInteger(day) && day >= 1 && day <= 30))].sort(
    (a, b) => a - b,
  );
}

function streakStats(completed: number[]): { currentStreak: number; longestStreak: number } {
  if (completed.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  let longest = 1;
  let run = 1;
  for (let i = 1; i < completed.length; i += 1) {
    if (completed[i] === completed[i - 1] + 1) {
      run += 1;
      longest = Math.max(longest, run);
    } else {
      run = 1;
    }
  }

  const completedSet = new Set(completed);
  let cursor = completed[completed.length - 1];
  let current = 0;
  while (completedSet.has(cursor)) {
    current += 1;
    cursor -= 1;
  }

  return { currentStreak: current, longestStreak: longest };
}

export function completedDayLocksSets(
  completedDays: number[],
  dayNumber: number,
  repeating: boolean,
): boolean {
  return !repeating && completedDays.includes(dayNumber);
}

export function getPlanCompletionStats(
  plan: ResolutionPlan,
  completedDays: number[],
): PlanCompletionStats {
  const completed = uniqueValidDays(completedDays);
  const completedSet = new Set(completed);
  const totalDays = plan.days.length || 30;
  const trainingDaysCompleted = plan.days.filter(
    (day) => day.kind === "training" && completedSet.has(day.dayNumber),
  ).length;
  const recoveryDaysCompleted = plan.days.filter(
    (day) => day.kind === "recovery" && completedSet.has(day.dayNumber),
  ).length;
  const nextIncompleteDay =
    plan.days.find((day) => !completedSet.has(day.dayNumber))?.dayNumber ?? null;
  const { currentStreak, longestStreak } = streakStats(completed);

  return {
    totalDays,
    completedCount: completed.length,
    remainingCount: Math.max(0, totalDays - completed.length),
    completionPercent: totalDays === 0 ? 0 : Math.round((completed.length / totalDays) * 100),
    currentStreak,
    longestStreak,
    nextIncompleteDay,
    trainingDaysCompleted,
    recoveryDaysCompleted,
    completedDays: completed,
  };
}

export function prescribedVolume(day: PlanDay): number {
  return day.exercises.reduce((sum, exercise) => {
    const target = exercise.targetReps ?? (exercise.targetHoldSeconds ? exercise.targetHoldSeconds / 5 : 0);
    return sum + exercise.sets * target;
  }, 0);
}

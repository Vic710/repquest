export type MuscleId =
  | "chest"
  | "front-delts"
  | "side-delts"
  | "rear-delts"
  | "triceps"
  | "biceps"
  | "forearms"
  | "traps"
  | "lats"
  | "upper-back"
  | "lower-back"
  | "core"
  | "hip-flexors"
  | "glutes"
  | "quads"
  | "hamstrings"
  | "calves"
  | "wrists";

export interface MuscleMapEntry {
  primary: MuscleId[];
  secondary: MuscleId[];
}

export const MUSCLE_LABELS: Record<MuscleId, string> = {
  chest: "Chest",
  "front-delts": "Front delts",
  "side-delts": "Side delts",
  "rear-delts": "Rear delts",
  triceps: "Triceps",
  biceps: "Biceps",
  forearms: "Forearms",
  traps: "Traps",
  lats: "Lats",
  "upper-back": "Upper back",
  "lower-back": "Lower back",
  core: "Core",
  "hip-flexors": "Hip flexors",
  glutes: "Glutes",
  quads: "Quads",
  hamstrings: "Hamstrings",
  calves: "Calves",
  wrists: "Wrists",
};

const DEFAULT_MUSCLES: MuscleMapEntry = {
  primary: ["core"],
  secondary: ["front-delts"],
};

/** Original anatomy tags for Skill Web nodes and tutorial moves. */
export const SKILL_MUSCLES: Record<string, MuscleMapEntry> = {
  foundation: { primary: ["core"], secondary: ["glutes", "front-delts"] },
  "incline-pushup": { primary: ["chest", "triceps"], secondary: ["front-delts", "core"] },
  pushup: { primary: ["chest", "triceps"], secondary: ["front-delts", "core"] },
  "diamond-pushup": { primary: ["triceps", "chest"], secondary: ["front-delts", "core"] },
  "pseudo-planche-pushup": {
    primary: ["front-delts", "chest"],
    secondary: ["triceps", "core", "wrists"],
  },
  "tuck-planche": {
    primary: ["front-delts", "core"],
    secondary: ["chest", "triceps", "wrists"],
  },
  "full-planche": {
    primary: ["front-delts", "core"],
    secondary: ["chest", "biceps", "wrists"],
  },
  "web-dead-hang": { primary: ["forearms", "lats"], secondary: ["traps", "core"] },
  "web-scap-pull": { primary: ["traps", "upper-back"], secondary: ["lats", "forearms"] },
  "negative-pullup": { primary: ["lats", "biceps"], secondary: ["upper-back", "core"] },
  pullup: { primary: ["lats", "biceps"], secondary: ["rear-delts", "core"] },
  "web-chest-to-bar": { primary: ["lats", "upper-back"], secondary: ["biceps", "core"] },
  "web-archer-pull": { primary: ["lats", "biceps"], secondary: ["upper-back", "core"] },
  "web-one-arm-pull": { primary: ["lats", "biceps"], secondary: ["forearms", "core"] },
  "tuck-front-lever": { primary: ["lats", "core"], secondary: ["rear-delts", "glutes"] },
  "full-front-lever": { primary: ["lats", "core"], secondary: ["rear-delts", "glutes"] },
  "muscle-up": { primary: ["lats", "triceps"], secondary: ["chest", "core"] },
  dip: { primary: ["triceps", "chest"], secondary: ["front-delts", "core"] },
  "ring-dip": { primary: ["triceps", "chest"], secondary: ["front-delts", "core"] },
  "web-pike-pushup": { primary: ["front-delts", "triceps"], secondary: ["traps", "core"] },
  "handstand-pushup": { primary: ["front-delts", "triceps"], secondary: ["traps", "core"] },
  "wall-handstand": { primary: ["front-delts", "traps"], secondary: ["core", "wrists"] },
  "freestanding-handstand": {
    primary: ["front-delts", "traps"],
    secondary: ["core", "wrists"],
  },
  plank: { primary: ["core"], secondary: ["front-delts", "glutes", "quads"] },
  "hollow-body": { primary: ["core", "hip-flexors"], secondary: ["quads"] },
  "knee-raises": { primary: ["hip-flexors", "core"], secondary: ["forearms"] },
  "leg-raises": { primary: ["hip-flexors", "core"], secondary: ["lats", "forearms"] },
  "web-tuck-lsit": { primary: ["core", "hip-flexors"], secondary: ["triceps", "quads"] },
  lsit: { primary: ["core", "hip-flexors"], secondary: ["triceps", "quads"] },
  vsit: { primary: ["core", "hip-flexors"], secondary: ["triceps", "quads"] },
  "web-dragon-flag": { primary: ["core", "lats"], secondary: ["hip-flexors", "glutes"] },
  "air-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "core"] },
  "bulgarian-split-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "core"] },
  "pistol-squat": { primary: ["quads", "glutes"], secondary: ["calves", "core"] },
  "shrimp-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "core"] },
  "web-dragon-squat": { primary: ["quads", "glutes"], secondary: ["hamstrings", "core"] },
  "web-elbow-lever": { primary: ["core", "front-delts"], secondary: ["triceps", "wrists"] },
  "web-human-flag": { primary: ["lats", "core"], secondary: ["front-delts", "glutes"] },
  "support-hold": { primary: ["triceps", "front-delts"], secondary: ["core"] },
  "assisted-pistol": { primary: ["quads", "glutes"], secondary: ["core"] },
  "lsit-pullup": { primary: ["lats", "core"], secondary: ["biceps", "hip-flexors"] },
  "weighted-pullup": { primary: ["lats", "biceps"], secondary: ["upper-back", "core"] },
  "adv-tuck-front-lever": { primary: ["lats", "core"], secondary: ["rear-delts"] },
  "adv-tuck-planche": { primary: ["front-delts", "core"], secondary: ["chest", "wrists"] },
  "straddle-front-lever": { primary: ["lats", "core"], secondary: ["glutes"] },
  "straddle-planche": { primary: ["front-delts", "core"], secondary: ["chest", "wrists"] },
  manna: { primary: ["core", "front-delts"], secondary: ["hip-flexors", "triceps"] },
};

export const TUTORIAL_MOVE_MUSCLES: Record<string, MuscleMapEntry> = {
  "push-up": SKILL_MUSCLES.pushup!,
  squat: SKILL_MUSCLES["air-squat"]!,
  "pull-up": SKILL_MUSCLES.pullup!,
  plank: SKILL_MUSCLES.plank!,
  dip: SKILL_MUSCLES.dip!,
  "pike-push-up": SKILL_MUSCLES["web-pike-pushup"]!,
  "l-sit": SKILL_MUSCLES.lsit!,
  handstand: SKILL_MUSCLES["wall-handstand"]!,
  pistol: SKILL_MUSCLES["pistol-squat"]!,
};

export function musclesForSkill(skillId: string): MuscleMapEntry {
  return SKILL_MUSCLES[skillId] ?? DEFAULT_MUSCLES;
}

export function musclesForTutorialMove(move: string): MuscleMapEntry {
  return TUTORIAL_MOVE_MUSCLES[move] ?? DEFAULT_MUSCLES;
}

export function muscleLabels(ids: MuscleId[]): string[] {
  return ids.map((id) => MUSCLE_LABELS[id]);
}

const BONE_MUSCLES: Array<{ test: RegExp; muscles: MuscleId[] }> = [
  { test: /breast|spine05|spine04/, muscles: ["chest"] },
  { test: /clavicle|shoulder01/, muscles: ["front-delts", "side-delts", "traps"] },
  { test: /upperarm/, muscles: ["biceps", "triceps", "front-delts", "rear-delts"] },
  { test: /lowerarm|wrist|metacarpal|finger/, muscles: ["forearms", "wrists"] },
  { test: /spine03|spine02/, muscles: ["lats", "upper-back", "core"] },
  { test: /spine01|pelvis/, muscles: ["core", "lower-back", "glutes", "hip-flexors"] },
  { test: /upperleg/, muscles: ["quads", "hamstrings", "glutes", "hip-flexors"] },
  { test: /lowerleg|foot|toe/, muscles: ["calves"] },
  { test: /neck/, muscles: ["traps"] },
];

export function musclesForBone(boneName: string): MuscleId[] {
  const name = boneName.toLowerCase();
  for (const entry of BONE_MUSCLES) {
    if (entry.test.test(name)) return entry.muscles;
  }
  return [];
}

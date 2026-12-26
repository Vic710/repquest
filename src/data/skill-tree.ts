import { CALISTHENICS_KB, getNode as getCuratedNode } from "@/data/calisthenics-kb";
import type { SkillNode, SkillTrack } from "@/lib/types";

interface SeedSkill {
  id: string;
  name: string;
  category: "Push" | "Pull" | "Core" | "Legs" | "Static Holds";
  description: string;
  requirement: string;
  prerequisites: string[];
  curatedId?: string;
}

const SEED: SeedSkill[] = [
  { id: "incline-pushup", name: "Incline Push-up", category: "Push", description: "Hands elevated pressing base.", requirement: "3 sets of 12 reps with hands elevated", prerequisites: [], curatedId: "push-incline" },
  { id: "pushup", name: "Push-up", category: "Push", description: "Full body tension, chest to floor.", requirement: "3 sets of 15 clean reps", prerequisites: ["incline-pushup"], curatedId: "push-standard" },
  { id: "diamond-pushup", name: "Diamond Push-up", category: "Push", description: "Hands together for triceps and inner chest.", requirement: "3 sets of 12 reps", prerequisites: ["pushup"], curatedId: "push-diamond" },
  { id: "pseudo-planche-pushup", name: "Pseudo Planche Push-up", category: "Push", description: "Lean forward over the hands.", requirement: "3 sets of 10 reps with shoulders past wrists", prerequisites: ["diamond-pushup"], curatedId: "push-pseudo-planche" },
  { id: "tuck-planche", name: "Tuck Planche", category: "Static Holds", description: "Feet off the ground, knees tucked.", requirement: "Hold 5s with hips at shoulder height", prerequisites: ["pseudo-planche-pushup"] },
  { id: "adv-tuck-planche", name: "Advanced Tuck Planche", category: "Static Holds", description: "Open the hips and flatten the back.", requirement: "Hold 5s with a flat back", prerequisites: ["tuck-planche"] },
  { id: "straddle-planche", name: "Straddle Planche", category: "Static Holds", description: "Legs wide and straight.", requirement: "Hold 3s with straight legs straddled", prerequisites: ["adv-tuck-planche"] },
  { id: "full-planche", name: "Full Planche", category: "Static Holds", description: "Whole body parallel to the ground.", requirement: "Hold 3s with legs together and straight", prerequisites: ["straddle-planche"] },
  { id: "negative-pullup", name: "Negative Pull-up", category: "Pull", description: "Jump up and lower slowly.", requirement: "3 sets of 5 reps with a 5s descent", prerequisites: [], curatedId: "pull-negatives" },
  { id: "pullup", name: "Pull-up", category: "Pull", description: "Chin over bar, full hang to top.", requirement: "3 sets of 8 strict reps", prerequisites: ["negative-pullup"], curatedId: "pull-ups" },
  { id: "lsit-pullup", name: "L-Sit Pull-up", category: "Pull", description: "Pull with legs held parallel.", requirement: "3 sets of 6 reps holding an L-sit", prerequisites: ["pullup", "lsit"] },
  { id: "muscle-up", name: "Muscle-up", category: "Pull", description: "Pull, transition, press.", requirement: "3 clean reps with no kip", prerequisites: ["pullup", "dip"], curatedId: "skills-muscle-up" },
  { id: "weighted-pullup", name: "Weighted Pull-up", category: "Pull", description: "Add load for raw pulling power.", requirement: "5 reps with +25% bodyweight", prerequisites: ["pullup"] },
  { id: "tuck-front-lever", name: "Tuck Front Lever", category: "Pull", description: "Hang horizontal with knees tucked.", requirement: "Hold 5s with body parallel to floor", prerequisites: ["pullup"], curatedId: "pull-tuck-lever" },
  { id: "adv-tuck-front-lever", name: "Advanced Tuck Front Lever", category: "Pull", description: "Open the hips, keep the back flat.", requirement: "Hold 5s with hips extended", prerequisites: ["tuck-front-lever"] },
  { id: "straddle-front-lever", name: "Straddle Front Lever", category: "Pull", description: "Straight legs, straddled wide.", requirement: "Hold 3s with straight straddled legs", prerequisites: ["adv-tuck-front-lever"] },
  { id: "full-front-lever", name: "Full Front Lever", category: "Pull", description: "Rigid line parallel to the ground.", requirement: "Hold 3s with legs together and straight", prerequisites: ["straddle-front-lever"], curatedId: "pull-front-lever" },
  { id: "knee-raises", name: "Hanging Knee Raises", category: "Core", description: "Hang and lift the knees.", requirement: "3 sets of 12 controlled reps", prerequisites: [], curatedId: "core-knee-raise" },
  { id: "leg-raises", name: "Hanging Leg Raises", category: "Core", description: "Straight legs to the bar.", requirement: "3 sets of 10 reps, toes to bar", prerequisites: ["knee-raises"] },
  { id: "plank", name: "Plank", category: "Core", description: "Rigid line from head to heel.", requirement: "Hold 60s with a neutral spine", prerequisites: [], curatedId: "core-plank" },
  { id: "hollow-body", name: "Hollow Body Hold", category: "Core", description: "Lower back pressed down, limbs extended.", requirement: "Hold 45s with arms and legs extended", prerequisites: ["plank"], curatedId: "core-hollow" },
  { id: "lsit", name: "L-Sit", category: "Core", description: "Legs parallel off the ground.", requirement: "Hold 15s with legs straight and parallel", prerequisites: ["leg-raises", "hollow-body"], curatedId: "core-lsit" },
  { id: "vsit", name: "V-Sit", category: "Core", description: "Raise the legs above parallel.", requirement: "Hold 5s with legs above hip height", prerequisites: ["lsit"] },
  { id: "manna", name: "Manna", category: "Core", description: "Hips above the hands, legs forward.", requirement: "Hold 3s in full manna position", prerequisites: ["vsit"] },
  { id: "air-squat", name: "Air Squat", category: "Legs", description: "Hips below parallel, chest up.", requirement: "3 sets of 20 reps full depth", prerequisites: [], curatedId: "legs-squat" },
  { id: "bulgarian-split-squat", name: "Bulgarian Split Squat", category: "Legs", description: "Rear foot elevated single-leg strength.", requirement: "3 sets of 12 reps per leg", prerequisites: ["air-squat"], curatedId: "legs-bulgarian" },
  { id: "assisted-pistol", name: "Assisted Pistol Squat", category: "Legs", description: "One-leg squat with light support.", requirement: "3 sets of 8 reps per leg with minimal assistance", prerequisites: ["bulgarian-split-squat"] },
  { id: "pistol-squat", name: "Pistol Squat", category: "Legs", description: "Full single-leg squat, no support.", requirement: "3 sets of 5 clean reps per leg", prerequisites: ["assisted-pistol"], curatedId: "legs-pistol" },
  { id: "shrimp-squat", name: "Shrimp Squat", category: "Legs", description: "Rear leg held behind.", requirement: "3 sets of 5 reps per leg", prerequisites: ["pistol-squat"], curatedId: "legs-shrimp" },
  { id: "support-hold", name: "Support Hold", category: "Static Holds", description: "Locked out above the bars.", requirement: "Hold 30s with depressed shoulders", prerequisites: [] },
  { id: "dip", name: "Dip", category: "Static Holds", description: "Lower until shoulders pass elbows.", requirement: "3 sets of 10 full-depth reps", prerequisites: ["support-hold"], curatedId: "push-dips" },
  { id: "ring-dip", name: "Ring Dips", category: "Static Holds", description: "Dips on rings.", requirement: "3 sets of 6 reps on rings", prerequisites: ["dip"] },
  { id: "wall-handstand", name: "Wall Handstand", category: "Static Holds", description: "Inverted against a wall.", requirement: "Hold 45s facing the wall", prerequisites: [], curatedId: "skills-wall-hs" },
  { id: "freestanding-handstand", name: "Freestanding Handstand", category: "Static Holds", description: "Balance with no wall.", requirement: "Hold 15s freestanding", prerequisites: ["wall-handstand"], curatedId: "skills-free-hs" },
  { id: "handstand-pushup", name: "Handstand Push-up", category: "Static Holds", description: "Press bodyweight overhead while inverted.", requirement: "3 sets of 5 full range reps", prerequisites: ["freestanding-handstand"] },
];

function trackFor(category: SeedSkill["category"]): SkillTrack {
  if (category === "Static Holds") return "skills";
  return category.toLowerCase() as SkillTrack;
}

function fromSeed(seed: SeedSkill, order: number): SkillNode {
  const curated = seed.curatedId ? getCuratedNode(seed.curatedId) : undefined;
  const hold =
    /\bhold\b/i.test(seed.requirement) ||
    (/\d+\s*s\b/i.test(seed.requirement) && !/\d+\s*reps?/i.test(seed.requirement));
  return {
    id: seed.id,
    track: trackFor(seed.category),
    name: curated?.name ?? seed.name,
    shortName: curated?.shortName ?? seed.name,
    order,
    unlockBenchmark: curated?.unlockBenchmark ?? seed.requirement,
    targetSets: curated?.targetSets ?? 3,
    targetReps: curated?.targetReps ?? (hold ? undefined : 8),
    targetHoldSeconds: curated?.targetHoldSeconds ?? (hold ? 15 : undefined),
    xpPerSet: curated?.xpPerSet ?? 70,
    aliases: [...(curated?.aliases ?? []), seed.name.toLowerCase(), seed.id],
    formCues: curated?.formCues ?? [
      seed.description,
      "Move with a quiet brace and full range.",
      "Stop the set when the shape breaks.",
    ],
    commonMistakes: curated?.commonMistakes ?? [
      "Rushing the hardest part of the range.",
      "Losing tension to chase extra reps.",
    ],
    regression: curated?.regression ?? "Return to the prerequisite skill and rebuild clean volume.",
    mobilityPrep: curated?.mobilityPrep,
    prerequisites: seed.prerequisites,
    nextNodeId: null,
  };
}

export const SKILL_TREE: SkillNode[] = SEED.map((seed, index) => fromSeed(seed, index + 1));

export const SKILL_TREE_CURRENT: Record<SkillTrack, string> = {
  pull: "pullup",
  push: "diamond-pushup",
  legs: "bulgarian-split-squat",
  core: "lsit",
  skills: "wall-handstand",
};

export const SKILL_TREE_MASTERED = [
  "incline-pushup",
  "pushup",
  "negative-pullup",
  "air-squat",
  "plank",
  "hollow-body",
  "knee-raises",
];

export function getSkill(id: string): SkillNode | undefined {
  return SKILL_TREE.find((node) => node.id === id) ?? CALISTHENICS_KB.find((node) => node.id === id);
}

export function skillsForTrack(track: SkillTrack): SkillNode[] {
  return SKILL_TREE.filter((node) => node.track === track);
}

export function prerequisitesMet(node: SkillNode, mastered: string[]): boolean {
  return (node.prerequisites ?? []).every((id) => mastered.includes(id));
}

export function skillStatus(
  node: SkillNode,
  mastered: string[],
): "mastered" | "current" | "locked" {
  if (mastered.includes(node.id)) return "mastered";
  if (prerequisitesMet(node, mastered)) return "current";
  return "locked";
}

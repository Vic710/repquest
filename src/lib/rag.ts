import corpus from "@/data/bodyweight-corpus.json";
import {
  CALISTHENICS_KB,
  getNode,
  kbAsGroundingText,
} from "@/data/calisthenics-kb";
import { SKILL_TREE, getSkill } from "@/data/skill-tree";
import {
  type FuzzyField,
  fuzzyRagRank,
  fuzzyRank,
  prepareQueryTokens,
  scoreQueryAgainstText,
} from "@/lib/fuzzySearch";
import type { BodyweightExercise, SkillNode } from "@/lib/types";

export const BODYWEIGHT_CORPUS = corpus as BodyweightExercise[];

/** @deprecated Prefer prepareQueryTokens from fuzzySearch — kept for tests and callers. */
export function tokenize(text: string): string[] {
  return prepareQueryTokens(text);
}

function kbNodeFields(node: SkillNode): FuzzyField[] {
  return [
    { text: node.name, weight: 1.25 },
    { text: node.shortName ?? "", weight: 1.1 },
    { text: node.aliases.join(" "), weight: 1.05 },
    { text: node.track, weight: 0.35 },
    { text: node.unlockBenchmark, weight: 0.45 },
    { text: node.regression, weight: 0.4 },
    { text: node.formCues.join(" "), weight: 0.65 },
    { text: node.commonMistakes.join(" "), weight: 0.35 },
    { text: node.id.replace(/-/g, " "), weight: 0.5 },
  ];
}

function corpusFields(exercise: BodyweightExercise): FuzzyField[] {
  return [
    { text: exercise.name, weight: 1.25 },
    { text: exercise.category, weight: 0.55 },
    { text: exercise.level, weight: 0.25 },
    { text: exercise.primaryMuscles.join(" "), weight: 0.75 },
    { text: exercise.secondaryMuscles.join(" "), weight: 0.5 },
    { text: exercise.instructions.join(" "), weight: 0.4 },
    { text: exercise.id.replace(/_/g, " "), weight: 0.35 },
  ];
}

export function retrieveNodes(query: string, limit = 3, pinnedId?: string): SkillNode[] {
  const ranked = fuzzyRagRank(CALISTHENICS_KB, query, {
    getFields: kbNodeFields,
    minScore: 36,
  });

  const picked: SkillNode[] = [];
  const pinned = pinnedId ? getSkill(pinnedId) ?? getNode(pinnedId) : undefined;
  if (pinned) {
    picked.push(pinned);
  }

  for (const entry of ranked) {
    if (picked.some((node) => node.id === entry.item.id)) {
      continue;
    }
    picked.push(entry.item);
    if (picked.length >= limit) {
      break;
    }
  }

  if (picked.length === 0) {
    const fallback = getNode("pull-ups");
    if (fallback) {
      picked.push(fallback);
    }
  }

  return picked.slice(0, limit);
}

export function retrieveCorpus(query: string, limit = 3): BodyweightExercise[] {
  return fuzzyRagRank(BODYWEIGHT_CORPUS, query, {
    getFields: corpusFields,
    minScore: 34,
    limit,
  }).map((entry) => entry.item);
}

function muscleMatches(exercise: BodyweightExercise, muscle: string): boolean {
  const trimmed = muscle.trim().toLowerCase();
  if (!trimmed) return true;
  const primaryHay = exercise.primaryMuscles.join(" ").toLowerCase();
  return (
    exercise.primaryMuscles.some((m) => m.toLowerCase() === trimmed) ||
    scoreQueryAgainstText(trimmed, primaryHay, 1) >= 28
  );
}

export const LIBRARY_MUSCLES: string[] = Array.from(
  new Set(BODYWEIGHT_CORPUS.flatMap((ex) => [...ex.primaryMuscles, ...ex.secondaryMuscles])),
).sort((a, b) => a.localeCompare(b));

export function searchLibrary(query: string, muscle = "", level = ""): BodyweightExercise[] {
  const filtered = BODYWEIGHT_CORPUS.filter((exercise) => {
    const matchesLevel = !level || exercise.level === level;
    return matchesLevel && muscleMatches(exercise, muscle);
  });

  if (prepareQueryTokens(query).length === 0) {
    return filtered.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 40);
  }

  return fuzzyRank(filtered, query, {
    getFields: corpusFields,
    limit: 40,
    minScore: 28,
    requireAllTokens: true,
  }).map((entry) => entry.item);
}

export function retrieveGrounding(query: string, pinnedId?: string): {
  nodes: SkillNode[];
  context: string;
  sourceIds: string[];
} {
  const nodes = retrieveNodes(query, 3, pinnedId);
  const treeHits = fuzzyRagRank(SKILL_TREE, query, {
    getFields: (node) => [
      { text: node.name, weight: 1.2 },
      { text: node.aliases.join(" "), weight: 1 },
      { text: node.id.replace(/-/g, " "), weight: 0.45 },
    ],
    minScore: 40,
    limit: 2,
  }).map((entry) => entry.item);
  const exercises = retrieveCorpus(query, 3);
  const merged = [...nodes];
  for (const node of treeHits) {
    if (!merged.some((item) => item.id === node.id)) merged.push(node);
  }
  const corpusContext = exercises
    .map(
      (exercise) =>
        `EXERCISE ${exercise.id} | ${exercise.name} | ${exercise.level} | ${exercise.primaryMuscles.join(", ")}\n${exercise.instructions.join(" ")}`,
    )
    .join("\n\n");
  return {
    nodes: merged.slice(0, 4),
    context: `${kbAsGroundingText(merged.slice(0, 4))}\n\n${corpusContext}`.trim(),
    sourceIds: [
      ...merged.slice(0, 4).map((node) => node.id),
      ...exercises.map((exercise) => exercise.id),
    ],
  };
}

const DOUBT_HINTS = [
  "?",
  "why",
  "how",
  "what",
  "when",
  "should",
  "form",
  "cue",
  "pain",
  "hurt",
  "progress",
  "unlock",
  "kya",
  "kaise",
  "kyun",
  "kyu",
  "kab",
  "samjhao",
  "batao",
];

function titleCaseSourceId(id: string): string {
  return id
    .replace(/^skills-/, "")
    .replace(/_/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function resolveRagSourceLabel(id: string): string {
  const skill = getSkill(id) ?? getSkill(id.replace(/^skills-/, ""));
  if (skill) return skill.name;
  const kbNode = getNode(id);
  if (kbNode) return kbNode.name;
  const exercise = BODYWEIGHT_CORPUS.find((entry) => entry.id === id);
  if (exercise) return exercise.name;
  return titleCaseSourceId(id);
}

export function formatRagSourceLabels(ids: string[], limit = 3): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const id of ids) {
    const label = resolveRagSourceLabel(id).trim();
    if (!label) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
    if (labels.length >= limit) break;
  }
  return labels;
}

export function detectCoachMode(
  text: string,
  explicit?: "set" | "doubt" | "auto",
): "set" | "doubt" {
  if (explicit === "set" || explicit === "doubt") {
    return explicit;
  }

  const lower = text.toLowerCase();
  const looksLikeQuestion = DOUBT_HINTS.some((hint) => lower.includes(hint));
  const looksLikeLog =
    /\b(\d+)\b/.test(lower) &&
    /(rep|reps|set|sets|hold|sec|second|kiya|kiye|completed|done|x\d)/.test(lower);

  if (looksLikeQuestion && !looksLikeLog) {
    return "doubt";
  }
  return "set";
}
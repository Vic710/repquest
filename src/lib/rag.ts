import corpus from "@/data/bodyweight-corpus.json";
import {
  CALISTHENICS_KB,
  getNode,
  kbAsGroundingText,
} from "@/data/calisthenics-kb";
import { SKILL_TREE, getSkill } from "@/data/skill-tree";
import type { BodyweightExercise, SkillNode } from "@/lib/types";

export const BODYWEIGHT_CORPUS = corpus as BodyweightExercise[];

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "for",
  "my",
  "me",
  "i",
  "aaj",
  "hai",
  "mein",
  "ke",
  "ki",
  "ka",
  "se",
  "ho",
  "gaya",
  "kiye",
  "kiya",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+\-×x\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

function scoreNode(node: SkillNode, query: string, tokens: string[]): number {
  const haystack = [
    node.id,
    node.name,
    node.shortName,
    node.track,
    node.unlockBenchmark,
    node.regression,
    ...node.aliases,
    ...node.formCues,
    ...node.commonMistakes,
  ]
    .join(" ")
    .toLowerCase();

  let score = 0;
  const lowerQuery = query.toLowerCase();

  for (const alias of node.aliases) {
    if (lowerQuery.includes(alias.toLowerCase())) {
      score += 12;
    }
  }

  if (lowerQuery.includes(node.name.toLowerCase())) {
    score += 10;
  }

  for (const token of tokens) {
    if (haystack.includes(token)) {
      score += token.length > 4 ? 3 : 1;
    }
  }

  return score;
}

export function retrieveNodes(query: string, limit = 3, pinnedId?: string): SkillNode[] {
  const tokens = tokenize(query);
  const ranked = CALISTHENICS_KB.map((node) => ({
    node,
    score: scoreNode(node, query, tokens),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const picked: SkillNode[] = [];
  const pinned = pinnedId ? getSkill(pinnedId) ?? getNode(pinnedId) : undefined;
  if (pinned) {
    picked.push(pinned);
  }

  for (const entry of ranked) {
    if (picked.some((node) => node.id === entry.node.id)) {
      continue;
    }
    picked.push(entry.node);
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

function corpusText(exercise: BodyweightExercise): string {
  return [
    exercise.name,
    exercise.level,
    exercise.category,
    ...exercise.primaryMuscles,
    ...exercise.secondaryMuscles,
    ...exercise.instructions,
  ].join(" ");
}

function bm25Score(queryTokens: string[], document: string, avgLen: number): number {
  const docTokens = tokenize(document);
  if (docTokens.length === 0 || queryTokens.length === 0) return 0;
  const tf = new Map<string, number>();
  for (const token of docTokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  const k1 = 1.2;
  const b = 0.75;
  let score = 0;
  for (const token of queryTokens) {
    const freq = tf.get(token) ?? 0;
    if (!freq) continue;
    const idf = Math.log(1 + 1 / (1 + freq));
    score +=
      idf *
      ((freq * (k1 + 1)) /
        (freq + k1 * (1 - b + b * (docTokens.length / Math.max(avgLen, 1)))));
  }
  return score;
}

export function retrieveCorpus(query: string, limit = 3): BodyweightExercise[] {
  const tokens = tokenize(query);
  const avgLen =
    BODYWEIGHT_CORPUS.reduce((sum, exercise) => sum + tokenize(corpusText(exercise)).length, 0) /
    Math.max(BODYWEIGHT_CORPUS.length, 1);
  return BODYWEIGHT_CORPUS.map((exercise) => ({
    exercise,
    score:
      bm25Score(tokens, corpusText(exercise), avgLen) +
      (tokens.some((token) => exercise.name.toLowerCase().includes(token)) ? 2 : 0),
  }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.exercise);
}

function nameRank(query: string, name: string): number {
  const q = query.trim().toLowerCase();
  const n = name.toLowerCase();
  if (!q) return 0;
  if (n === q) return 100;
  if (n.startsWith(q) || n.split(/[^a-z0-9]+/).includes(q)) return 80;
  if (n.includes(q)) return 60;
  const tokens = tokenize(query);
  if (tokens.length > 0 && tokens.every((token) => n.includes(token))) return 40;
  return 0;
}

export function searchLibrary(query: string, muscle = "", level = ""): BodyweightExercise[] {
  const tokens = tokenize(query);
  return BODYWEIGHT_CORPUS.filter((exercise) => {
    const haystack = corpusText(exercise).toLowerCase();
    const matchesQuery = tokens.length === 0 || tokens.every((token) => haystack.includes(token));
    const matchesMuscle =
      !muscle ||
      exercise.primaryMuscles.includes(muscle) ||
      exercise.secondaryMuscles.includes(muscle);
    const matchesLevel = !level || exercise.level === level;
    return matchesQuery && matchesMuscle && matchesLevel;
  })
    .sort((a, b) => nameRank(query, b.name) - nameRank(query, a.name) || a.name.localeCompare(b.name))
    .slice(0, 40);
}

export function retrieveGrounding(query: string, pinnedId?: string): {
  nodes: SkillNode[];
  context: string;
  sourceIds: string[];
} {
  const nodes = retrieveNodes(query, 3, pinnedId);
  const treeHits = SKILL_TREE.filter((node) =>
    tokenize(query).some((token) =>
      `${node.name} ${node.aliases.join(" ")}`.toLowerCase().includes(token),
    ),
  ).slice(0, 2);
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

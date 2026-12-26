import {
  CALISTHENICS_KB,
  getNode,
  kbAsGroundingText,
} from "@/data/calisthenics-kb";
import type { SkillNode } from "@/lib/types";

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
  const pinned = pinnedId ? getNode(pinnedId) : undefined;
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

export function retrieveGrounding(query: string, pinnedId?: string): {
  nodes: SkillNode[];
  context: string;
} {
  const nodes = retrieveNodes(query, 3, pinnedId);
  return { nodes, context: kbAsGroundingText(nodes) };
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

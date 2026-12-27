/**
 * Lightweight fuzzy search for calisthenics exercise / skill names.
 * No external deps — tuned for mobile list filtering.
 */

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
  "reps",
  "rep",
  "sets",
  "set",
]);

/** Shorthand → expanded normalized phrases (tokens added to the query). */
const CALISTHENICS_ALIASES: Record<string, string[]> = {
  hspu: ["handstand push up", "handstand push-up"],
  hs: ["handstand"],
  mu: ["muscle up", "muscle-up", "muscleup"],
  fl: ["front lever"],
  bl: ["back lever"],
  pl: ["planche"],
  oap: ["one arm pull up", "one-arm pull-up"],
  oapu: ["one arm push up", "one-arm push-up"],
  lsit: ["l sit", "l-sit"],
  vsit: ["v sit", "v-sit"],
  bw: ["bodyweight", "calisthenics"],
  pullup: ["pull up", "pull-up"],
  pushup: ["push up", "push-up"],
  chinup: ["chin up", "chin-up"],
  dips: ["dip"],
  abs: ["abdominal", "core"],
  pistol: ["pistol squat"],
  hindu: ["dand"],
  baithak: ["squat"],
  dand: ["hindu push up"],
  ctb: ["chest to bar", "chest-to-bar"],
  scap: ["scapular"],
};

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[''`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function compactSearchText(value: string): string {
  return normalizeSearchText(value).replace(/\s+/g, "");
}

function splitWords(norm: string): string[] {
  if (!norm) return [];
  return norm.split(" ").filter(Boolean);
}

export function prepareQueryTokens(rawQuery: string): string[] {
  const norm = normalizeSearchText(rawQuery);
  if (!norm) return [];

  const tokens = new Set<string>();
  for (const part of norm.split(" ")) {
    if (part.length < 2 || STOP_WORDS.has(part)) continue;
    tokens.add(part);
    const expanded = CALISTHENICS_ALIASES[part];
    if (expanded) {
      for (const phrase of expanded) {
        const phraseNorm = normalizeSearchText(phrase);
        if (phraseNorm.length >= 2) tokens.add(phraseNorm);
      }
    }
  }

  return [...tokens];
}

function maxEditDistance(tokenLen: number): number {
  if (tokenLen <= 3) return 0;
  if (tokenLen <= 5) return 1;
  if (tokenLen <= 8) return 2;
  return 3;
}

function damerauLevenshtein(a: string, b: string, max: number): number | null {
  if (a === b) return 0;
  if (!a.length || !b.length) return null;
  if (Math.abs(a.length - b.length) > max) return null;

  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[] = new Array(cols);
  for (let j = 0; j < cols; j++) dp[j] = j;

  for (let i = 1; i < rows; i++) {
    let prev = dp[0];
    dp[0] = i;
    let rowMin = dp[0];
    for (let j = 1; j < cols; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[j] = Math.min(dp[j], dp[j - 2] + cost);
      }
      prev = temp;
      rowMin = Math.min(rowMin, dp[j]);
    }
    if (rowMin > max) return null;
  }
  const dist = dp[cols - 1];
  return dist <= max ? dist : null;
}

function isSubsequence(needle: string, hay: string): boolean {
  if (!needle) return true;
  let i = 0;
  for (let c = 0; c < hay.length; c++) {
    if (hay[c] === needle[i]) i++;
    if (i === needle.length) return true;
  }
  return false;
}

function wordBoundaryIncludes(hay: string, token: string): boolean {
  const re = new RegExp(`(^|\\s)${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`);
  return re.test(hay);
}

function scoreTokenAgainstTextOnce(token: string, fieldText: string): number {
  const t = normalizeSearchText(token);
  const compactT = compactSearchText(token);
  if (!t || t.length < 2) return 0;

  const field = normalizeSearchText(fieldText);
  const compactField = compactSearchText(fieldText);
  if (!field) return 0;

  if (field === t) return 100;
  if (compactField === compactT) return 98;

  if (field.startsWith(`${t} `) || field === t || field.startsWith(t)) return 88;
  if (compactField.startsWith(compactT)) return 86;

  if (wordBoundaryIncludes(field, t)) return 78;
  if (field.includes(` ${t} `) || field.endsWith(` ${t}`)) return 76;
  if (field.includes(t)) return 68;
  if (compactField.includes(compactT)) return 66;

  if (compactT.length >= 4 && isSubsequence(compactT, compactField)) {
    const ratio = compactT.length / compactField.length;
    if (ratio >= 0.45) return 52;
  }

  const maxDist = maxEditDistance(compactT.length >= t.length ? compactT.length : t.length);
  if (maxDist > 0) {
    let bestFuzzy = 0;
    const words = splitWords(field);
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      if (Math.abs(word.length - t.length) <= maxDist) {
        const dist = damerauLevenshtein(t, word, maxDist);
        if (dist !== null) {
          bestFuzzy = Math.max(bestFuzzy, 46 - dist * 8);
        }
      }
      if (i + 1 < words.length) {
        const pair = word + words[i + 1];
        if (Math.abs(pair.length - compactT.length) <= maxDist) {
          const distPair = damerauLevenshtein(compactT, pair, maxDist);
          if (distPair !== null) {
            bestFuzzy = Math.max(bestFuzzy, 46 - distPair * 8);
          }
        }
      }
    }
    if (compactT.length >= 5 && Math.abs(compactField.length - compactT.length) <= maxDist) {
      const distCompact = damerauLevenshtein(compactT, compactField, maxDist);
      if (distCompact !== null) {
        bestFuzzy = Math.max(bestFuzzy, 48 - distCompact * 8);
      }
    } else if (compactT.length >= 5 && compactField.includes(compactT.slice(0, 4))) {
      const slice = compactField.slice(0, compactT.length + maxDist);
      const distCompact = damerauLevenshtein(compactT, slice, maxDist);
      if (distCompact !== null) {
        bestFuzzy = Math.max(bestFuzzy, 44 - distCompact * 8);
      }
    }
    if (bestFuzzy >= 28) return bestFuzzy;
  }

  return 0;
}

/**
 * Score a single query token against a field string (0 = no match).
 */
export function scoreTokenAgainstText(token: string, fieldText: string): number {
  let best = scoreTokenAgainstTextOnce(token, fieldText);
  const key = compactSearchText(token);
  const expanded = CALISTHENICS_ALIASES[key];
  if (expanded) {
    for (const phrase of expanded) {
      best = Math.max(best, scoreTokenAgainstTextOnce(phrase, fieldText));
    }
  }
  return best;
}

export type FuzzyField = {
  text: string;
  weight: number;
};

export type FuzzyRankOptions<T> = {
  getFields: (item: T) => FuzzyField[];
  limit?: number;
  /** Minimum total score to include (default 28). */
  minScore?: number;
  /** When false, empty query returns all items with score 0 (default true). */
  requireAllTokens?: boolean;
};

/**
 * Rank items by fuzzy relevance to query. Empty query returns all items (score 0) in original order.
 */
export function fuzzyRank<T>(
  items: T[],
  rawQuery: string,
  options: FuzzyRankOptions<T>,
): { item: T; score: number }[] {
  const tokens = prepareQueryTokens(rawQuery);
  const minScore = options.minScore ?? 28;
  const requireAllTokens = options.requireAllTokens ?? true;

  if (tokens.length === 0) {
    return items.map((item) => ({ item, score: 0 }));
  }

  const ranked: { item: T; score: number }[] = [];

  for (const item of items) {
    const fields = options.getFields(item).filter((f) => f.text.trim());
    let total = 0;
    let matchedTokens = 0;

    for (const token of tokens) {
      let best = 0;
      for (const field of fields) {
        const s = scoreTokenAgainstText(token, field.text);
        if (s > 0) best = Math.max(best, Math.round(s * field.weight));
      }
      if (best > 0) {
        matchedTokens++;
        total += best;
      }
    }

    if (requireAllTokens && matchedTokens < tokens.length) continue;
    if (!requireAllTokens && matchedTokens === 0) continue;
    if (total < minScore) continue;

    ranked.push({ item, score: total });
  }

  ranked.sort((a, b) => b.score - a.score || 0);
  const limit = options.limit;
  return limit ? ranked.slice(0, limit) : ranked;
}

export function fuzzyFilter<T>(items: T[], rawQuery: string, options: FuzzyRankOptions<T>): T[] {
  return fuzzyRank(items, rawQuery, options).map((entry) => entry.item);
}

/** True when query is empty or fuzzy match exceeds threshold. */
export function fuzzyMatchesQuery(
  rawQuery: string,
  fields: FuzzyField[],
  minScore = 28,
): boolean {
  const tokens = prepareQueryTokens(rawQuery);
  if (tokens.length === 0) return true;

  let total = 0;
  for (const token of tokens) {
    let best = 0;
    for (const field of fields) {
      const s = scoreTokenAgainstText(token, field.text);
      if (s > 0) best = Math.max(best, Math.round(s * field.weight));
    }
    if (best === 0) return false;
    total += best;
  }
  return total >= minScore;
}

/** Best score for a full query against one haystack (all tokens must match). */
export function scoreQueryAgainstText(rawQuery: string, text: string, weight = 1): number {
  const tokens = prepareQueryTokens(rawQuery);
  if (tokens.length === 0) return 0;
  let total = 0;
  for (const token of tokens) {
    const s = scoreTokenAgainstText(token, text);
    if (s === 0) return 0;
    total += Math.round(s * weight);
  }
  return total;
}

/**
 * Sum-of-hits scoring for long natural-language queries (RAG). Does not require every token to match.
 */
export function fuzzyRagScore(rawQuery: string, fields: FuzzyField[]): number {
  const tokens = prepareQueryTokens(rawQuery);
  if (tokens.length === 0) return 0;

  let total = 0;
  let hits = 0;
  for (const token of tokens) {
    let best = 0;
    for (const field of fields) {
      if (!field.text) continue;
      best = Math.max(best, Math.round(scoreTokenAgainstText(token, field.text) * field.weight));
    }
    if (best > 0) {
      hits++;
      total += best;
    }
  }

  const primary = fields.find((f) => f.weight >= 1)?.text ?? fields[0]?.text ?? "";
  if (primary) {
    const phrase = scoreQueryAgainstText(rawQuery, primary, 1);
    if (phrase > total) total = phrase;
  }

  if (hits === 0) return 0;
  if (tokens.length >= 5 && hits < 2 && total < 55) return 0;
  return total;
}

export function fuzzyRagRank<T>(
  items: T[],
  rawQuery: string,
  options: Omit<FuzzyRankOptions<T>, "requireAllTokens"> & { minScore?: number },
): { item: T; score: number }[] {
  const minScore = options.minScore ?? 32;
  const ranked: { item: T; score: number }[] = [];
  for (const item of items) {
    const score = fuzzyRagScore(rawQuery, options.getFields(item));
    if (score >= minScore) ranked.push({ item, score });
  }
  ranked.sort((a, b) => b.score - a.score);
  return options.limit ? ranked.slice(0, options.limit) : ranked;
}
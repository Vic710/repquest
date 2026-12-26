import { retrieveNodes } from "@/lib/rag";
import { isValidWeeklyBriefField, weeklyBriefFromJsonFields } from "@/lib/weeklyRecap";
import type {
  CoachDoubtResult,
  CoachSetResult,
  CoachWeeklyBriefBody,
  SkillNode,
} from "@/lib/types";

export function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1]?.trim() ?? trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(candidate.slice(start, end + 1));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return fallback;
}

function asBoolean(value: unknown, fallback = false): boolean {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    return value.toLowerCase() === "true";
  }
  return fallback;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function heuristicSetParse(text: string, node: SkillNode): {
  exercise: string;
  reps: number;
  sets: number;
  holdSeconds: number | null;
  formNote: string;
} {
  const lower = text.toLowerCase();
  const setsMatch = lower.match(/(\d+)\s*[x×]\s*(\d+)/);
  const holdMatch = lower.match(/(\d+)\s*(s|sec|secs|second|seconds)\b/);
  const repsMatch = lower.match(/(\d+)\s*(rep|reps|pull|push|squat)?/);

  let sets = 1;
  let reps = node.targetReps ?? 0;
  let holdSeconds: number | null = node.targetHoldSeconds ?? null;

  if (setsMatch) {
    sets = clamp(Number(setsMatch[1]), 1, 10);
    const second = Number(setsMatch[2]);
    if (node.targetHoldSeconds) {
      holdSeconds = clamp(second, 1, 180);
      reps = 0;
    } else {
      reps = clamp(second, 1, 100);
    }
  } else if (holdMatch) {
    holdSeconds = clamp(Number(holdMatch[1]), 1, 180);
    reps = 0;
  } else if (repsMatch) {
    reps = clamp(Number(repsMatch[1]), 1, 100);
    holdSeconds = node.targetHoldSeconds ? reps : null;
    if (node.targetHoldSeconds) {
      reps = 0;
    }
  }

  const messy =
    /kip|swing|sag|half|cheat|cramp|pain|form toot|last \d/.test(lower);
  const formNote = messy
    ? "Form broke down on the later reps. Keep the next set stricter."
    : "Logged from your report. Keep the same standard next set.";

  return {
    exercise: node.name,
    reps,
    sets,
    holdSeconds,
    formNote,
  };
}

export function computeXp(node: SkillNode, reps: number, sets: number, holdSeconds: number | null, messy: boolean): number {
  const volume = holdSeconds
    ? Math.round((holdSeconds / Math.max(node.targetHoldSeconds ?? 20, 1)) * node.xpPerSet)
    : Math.round((reps / Math.max(node.targetReps ?? 8, 1)) * node.xpPerSet);
  const total = volume * Math.max(sets, 1);
  return clamp(messy ? Math.round(total * 0.75) : total, 10, 400);
}

export function normalizeSetResult(
  raw: Record<string, unknown> | null,
  text: string,
  fallbackNode: SkillNode,
  latencyMs: number,
  modelUsed: string,
  ragNodeIds: string[],
): CoachSetResult {
  const heuristic = heuristicSetParse(text, fallbackNode);
  const matchedNodeId =
    asString(raw?.matchedNodeId) && retrieveNodes(asString(raw?.exercise) || text, 1)[0]
      ? asString(raw?.matchedNodeId, fallbackNode.id)
      : fallbackNode.id;

  const reps = clamp(asNumber(raw?.reps, heuristic.reps), 0, 100);
  const sets = clamp(asNumber(raw?.sets, heuristic.sets), 1, 12);
  const holdSecondsRaw = raw?.holdSeconds;
  const holdSeconds =
    holdSecondsRaw === null || holdSecondsRaw === undefined
      ? heuristic.holdSeconds
      : clamp(asNumber(holdSecondsRaw, heuristic.holdSeconds ?? 0), 0, 180) || null;

  const messy = /kip|swing|sag|cheat|cramp/i.test(
    `${text} ${asString(raw?.formNote)}`,
  );
  const xpEarned = clamp(
    asNumber(
      raw?.xpEarned,
      computeXp(fallbackNode, reps || heuristic.reps, sets, holdSeconds, messy),
    ),
    10,
    400,
  );

  return {
    kind: "set",
    exercise: asString(raw?.exercise, heuristic.exercise) || fallbackNode.name,
    reps,
    sets,
    holdSeconds,
    xpEarned,
    questDelta: Math.max(1, clamp(asNumber(raw?.questDelta, sets || 1), 0, 12) || sets || 1),
    formNote: asString(raw?.formNote, heuristic.formNote),
    coachCue:
      asString(raw?.coachCue) ||
      "Set logged. Next round, keep every rep identical to the first.",
    unlockedNext: asBoolean(raw?.unlockedNext, false),
    matchedNodeId: matchedNodeId || fallbackNode.id,
    latencyMs,
    modelUsed,
    ragNodeIds,
  };
}

export function normalizeWeeklyBrief(
  raw: Record<string, unknown> | null,
  rawText: string,
): CoachWeeklyBriefBody | null {
  const fromJson = weeklyBriefFromJsonFields(raw);
  if (fromJson) return fromJson;

  const fromLabels = rawText.trim();
  const legacy = /Win:\s*.+/i.test(fromLabels) ? fromLabels : null;
  if (!legacy) return null;
  const winMatch = legacy.match(/Win:\s*([\s\S]+?)(?=\s+Balance:|\n|$)/i)?.[1]?.trim();
  const balanceMatch = legacy.match(
    /Balance:\s*([\s\S]+?)(?=\s+Next focus:|\s+Next week focus:|\n|$)/i,
  )?.[1]?.trim();
  const nextMatch =
    legacy.match(/Next focus:\s*([\s\S]+)$/i)?.[1]?.trim() ??
    legacy.match(/Next week focus:\s*([\s\S]+)$/i)?.[1]?.trim();
  if (!winMatch || !balanceMatch || !nextMatch) return null;
  const brief = {
    win: winMatch.replace(/\s+/g, " "),
    balance: balanceMatch.replace(/\s+/g, " "),
    nextFocus: nextMatch.replace(/\s+/g, " "),
  };
  if (
    !isValidWeeklyBriefField(brief.win) ||
    !isValidWeeklyBriefField(brief.balance) ||
    !isValidWeeklyBriefField(brief.nextFocus)
  ) {
    return null;
  }
  return brief;
}

export function formatWeeklyBriefAnswer(brief: CoachWeeklyBriefBody): string {
  return `Win: ${brief.win}\nBalance: ${brief.balance}\nNext focus: ${brief.nextFocus}`;
}

export function normalizeDoubtResult(
  raw: Record<string, unknown> | null,
  fallbackNode: SkillNode,
  latencyMs: number,
  modelUsed: string,
  ragNodeIds: string[],
  rawText: string,
): CoachDoubtResult {
  const answer =
    asString(raw?.answer) ||
    asString(raw?.coachCue) ||
    rawText.trim() ||
    `${fallbackNode.name}: ${fallbackNode.formCues[0]} Regression: ${fallbackNode.regression}`;

  return {
    kind: "doubt",
    answer,
    coachCue:
      asString(raw?.coachCue) ||
      fallbackNode.formCues[0] ||
      "Stay strict on the current node before chasing the next skill.",
    matchedNodeId: asString(raw?.matchedNodeId, fallbackNode.id) || fallbackNode.id,
    latencyMs,
    modelUsed,
    ragNodeIds,
  };
}

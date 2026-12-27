import { scoreQueryAgainstText } from "@/lib/fuzzySearch";
import type { FormMovementId } from "@/lib/pose";
import { skillsForTrack, getSkill, prerequisitesMet } from "@/data/skill-tree";
import type { ProgressLogSlice } from "@/lib/progress";
import type { SkillNode, SkillTrack } from "@/lib/types";

export type SkillTutorialMove =
  | "pull-up"
  | "push-up"
  | "dip"
  | "squat"
  | "plank"
  | "pike-push-up"
  | "l-sit"
  | "handstand"
  | "pistol";

export type SkillRoadmapStatus = "unlocked" | "in_progress" | "available" | "locked";

export interface SkillRoadmapEntry {
  nodeId: string;
  track: SkillTrack;
  status: SkillRoadmapStatus;
  benchmarkLabel: string;
  targetReps: number | null;
  targetHoldSeconds: number | null;
  bestReps: number;
  bestHoldSeconds: number;
  progress: number;
  videoVerified: boolean;
  tutorialMove: SkillTutorialMove;
  formMovementId: FormMovementId | null;
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function nodeMatchTokens(node: SkillNode): string[] {
  const tokens = new Set<string>();
  for (const raw of [node.id, node.name, node.shortName, ...node.aliases]) {
    const n = normalizeName(raw);
    if (n) tokens.add(n);
  }
  return [...tokens];
}

export function logMatchesSkillNode(log: ProgressLogSlice, node: SkillNode): boolean {
  const logName = log.exerciseName.trim();
  if (!logName) return false;
  const hay = nodeMatchTokens(node).join(" ");
  if (scoreQueryAgainstText(logName, hay, 1) >= 28) return true;
  return scoreQueryAgainstText(hay, logName, 1) >= 28;
}

function benchmarkDescribesReps(benchmark: string): boolean {
  if (/\d+\s*reps?/i.test(benchmark)) return true;
  if (/\bsets?\s+of\s+\d+/i.test(benchmark) && /\breps?\b/i.test(benchmark)) return true;
  if (/\d+\s*×\s*\d+\s*s\b/i.test(benchmark)) return false;
  if (/\d+\s*×\s*\d+/i.test(benchmark)) return true;
  if (/push-?ups?/i.test(benchmark)) return true;
  return false;
}

function nodeDescribesRepSkill(node: SkillNode): boolean {
  const name = node.name.toLowerCase();
  const id = node.id.toLowerCase();
  if (/push-?up|pseudo-planche-push|muscle-up|pull-?up|dip\b|squat|pistol|raise/i.test(id)) {
    return true;
  }
  if (/push-?up/i.test(name) && !/\bhold\b/.test(name)) return true;
  return benchmarkDescribesReps(node.unlockBenchmark);
}

/** True when progress should track hold seconds, not rep count. */
export function skillNodeUsesHoldMetric(node: SkillNode): boolean {
  const benchmark = node.unlockBenchmark.toLowerCase();
  const name = node.name.toLowerCase();

  if (nodeDescribesRepSkill(node)) {
    const explicitHoldOnly =
      /^\s*hold\b/i.test(benchmark) ||
      (/\bhold\s+\d+\s*s\b/i.test(node.unlockBenchmark) && !benchmarkDescribesReps(node.unlockBenchmark));
    if (!explicitHoldOnly) return false;
  }

  if ((node.targetReps ?? 0) > 0) {
    const explicitHoldOnly =
      /^\s*hold\b/i.test(benchmark) ||
      (/\bhold\s+\d+\s*s\b/i.test(node.unlockBenchmark) && !benchmarkDescribesReps(node.unlockBenchmark));
    if (!explicitHoldOnly) return false;
  }

  if (/\b(reps?|rep\b)/i.test(node.unlockBenchmark) && !/^\s*hold\b/i.test(benchmark)) {
    if (!/\bhold\b/.test(benchmark) || /\d+\s*reps?/.test(benchmark)) {
      return false;
    }
  }

  if (/\bhold\s+\d+\s*s|\d+\s*s\s+hold|hold\s+\d+s/i.test(node.unlockBenchmark)) {
    return true;
  }
  if (/\bhold\b/.test(benchmark) && !benchmarkDescribesReps(node.unlockBenchmark)) {
    return true;
  }

  const staticHoldId =
    /(?:^|[-])(?:tuck|adv-tuck|straddle|full)-planche(?!-push)|lever|flag|support-hold/i.test(
      node.id,
    ) || /\b(dead hang|active hang|support hold|plank|hollow)\b/i.test(name);
  if (
    staticHoldId &&
    !benchmarkDescribesReps(node.unlockBenchmark) &&
    !/\bhandstand push/i.test(name)
  ) {
    return true;
  }

  const holdCueId =
    /hang|plank|hollow|manna|vsit|lsit/i.test(node.id) || (/\bhold\b/.test(name) && !/push-?up/i.test(name));
  if (holdCueId && !benchmarkDescribesReps(node.unlockBenchmark)) {
    return true;
  }

  return (node.targetReps == null || node.targetReps === 0) && (node.targetHoldSeconds ?? 0) > 0;
}

function repTargetFromNode(node: SkillNode): number | null {
  if ((node.targetReps ?? 0) > 0 && !skillNodeUsesHoldMetric(node)) {
    return node.targetReps!;
  }
  const patterns = [
    /(\d+)\s*clean\s+reps?/i,
    /sets?\s+of\s+(\d+)\s+[^,]*reps?/i,
    /(\d+)\s+reps?\s+with/i,
    /(\d+)\s+full[- ]depth\s+reps?/i,
    /×\s*(\d+)\b/i,
    /\d+\s*×\s*(\d+)/i,
    /(\d+)\s+reps?/i,
  ];
  for (const pattern of patterns) {
    const match = node.unlockBenchmark.match(pattern);
    if (match) return Number(match[1]);
  }
  return null;
}

function holdTargetFromNode(node: SkillNode): number | null {
  if ((node.targetHoldSeconds ?? 0) > 0) return node.targetHoldSeconds!;
  const match =
    node.unlockBenchmark.match(/hold\s+(\d+)\s*s/i) ??
    node.unlockBenchmark.match(/(\d+)\s*s\s+hold/i) ??
    node.unlockBenchmark.match(/×\s*(\d+)\s*s\b/i);
  return match ? Number(match[1]) : null;
}

export function bestPerformanceForNode(
  logs: ProgressLogSlice[],
  node: SkillNode,
): { bestReps: number; bestHoldSeconds: number; videoVerified: boolean } {
  const matching = logs.filter((log) => logMatchesSkillNode(log, node));
  let bestReps = 0;
  let bestHoldSeconds = 0;
  let videoVerified = false;
  const hold = skillNodeUsesHoldMetric(node);

  for (const log of matching) {
    if (hold) {
      const holdVal = log.holdSeconds ?? 0;
      if (holdVal > bestHoldSeconds) {
        bestHoldSeconds = holdVal;
        videoVerified = Boolean(log.verified);
      }
    } else if (log.reps > bestReps) {
      bestReps = log.reps;
      videoVerified = Boolean(log.verified);
    }
  }

  return { bestReps, bestHoldSeconds, videoVerified };
}

export function roadmapStatusForNode(
  node: SkillNode,
  masteredNodeIds: string[],
  prereqsMet: boolean,
  perf?: { bestReps: number; bestHoldSeconds: number },
): SkillRoadmapStatus {
  if (masteredNodeIds.includes(node.id)) return "unlocked";
  const hold = skillNodeUsesHoldMetric(node);
  const target = hold
    ? (holdTargetFromNode(node) ?? node.targetHoldSeconds ?? 1)
    : (repTargetFromNode(node) ?? node.targetReps ?? 1);
  const best = hold ? (perf?.bestHoldSeconds ?? 0) : (perf?.bestReps ?? 0);
  if (best >= target) return "unlocked";
  if (best > 0 && best < target) return "in_progress";
  if (best === 0 && !prereqsMet) return "locked";
  return "available";
}

export function progressRatioForNode(
  node: SkillNode,
  bestReps: number,
  bestHoldSeconds: number,
): number {
  const hold = skillNodeUsesHoldMetric(node);
  if (hold) {
    const target = holdTargetFromNode(node) ?? node.targetHoldSeconds ?? 1;
    return Math.min(1, bestHoldSeconds / Math.max(1, target));
  }
  const target = repTargetFromNode(node) ?? node.targetReps ?? 1;
  return Math.min(1, bestReps / Math.max(1, target));
}

export function benchmarkLabelForNode(node: SkillNode): string {
  if (skillNodeUsesHoldMetric(node)) {
    const seconds = holdTargetFromNode(node);
    if (seconds) return `${seconds}s hold`;
  }
  const reps = repTargetFromNode(node);
  if (reps) return `${reps} clean reps`;
  return node.unlockBenchmark;
}

export function tutorialMoveForNode(nodeId: string, track: SkillTrack): SkillTutorialMove {
  if (nodeId.includes("vsit") || nodeId === "vsit") return "l-sit";
  if (nodeId.includes("front-lever") || nodeId.includes("front_lever")) return "plank";
  if (nodeId.includes("pike") || nodeId.includes("hspu")) return "pike-push-up";
  if (nodeId.includes("plank")) return "plank";
  if (nodeId.includes("l-sit") || nodeId.includes("lsit")) return "l-sit";
  if (nodeId.includes("handstand") || nodeId.includes("hs")) return "handstand";
  if (nodeId.includes("pistol")) return "pistol";
  if (nodeId.includes("squat") || track === "legs") return "squat";
  if (nodeId.includes("dip")) return "dip";
  if (track === "push") return "push-up";
  return "pull-up";
}

export function formMovementForSkillNode(
  nodeId: string,
  track: SkillTrack,
): FormMovementId | null {
  const move = tutorialMoveForNode(nodeId, track);
  if (move === "l-sit" || move === "handstand" || move === "pistol") return null;
  return move;
}

export function coachQuestionForSkillNode(node: SkillNode): string {
  return `I'm working toward ${node.name}. My benchmark is ${node.unlockBenchmark}. What's the smartest progression and one form cue I should focus on?`;
}

export function buildRoadmapForTrack(
  track: SkillTrack,
  logs: ProgressLogSlice[],
  masteredNodeIds: string[],
): SkillRoadmapEntry[] {
  return skillsForTrack(track).map((node) => {
    const perf = bestPerformanceForNode(logs, node);
    const met = prerequisitesMet(node, masteredNodeIds);
    const status = roadmapStatusForNode(node, masteredNodeIds, met, perf);
    const progress = progressRatioForNode(node, perf.bestReps, perf.bestHoldSeconds);
    const tutorialMove = tutorialMoveForNode(node.id, track);
    const holdMetric = skillNodeUsesHoldMetric(node);
    return {
      nodeId: node.id,
      track,
      status,
      benchmarkLabel: benchmarkLabelForNode(node),
      targetReps: holdMetric ? null : repTargetFromNode(node),
      targetHoldSeconds: holdMetric ? holdTargetFromNode(node) : null,
      bestReps: perf.bestReps,
      bestHoldSeconds: perf.bestHoldSeconds,
      progress,
      videoVerified: perf.videoVerified && progress > 0,
      tutorialMove,
      formMovementId: formMovementForSkillNode(node.id, track),
    };
  });
}

export function getRoadmapEntry(
  nodeId: string,
  logs: ProgressLogSlice[],
  masteredNodeIds: string[],
): SkillRoadmapEntry | null {
  const node = getSkill(nodeId);
  if (!node) return null;
  return buildRoadmapForTrack(node.track, logs, masteredNodeIds).find(
    (entry) => entry.nodeId === nodeId,
  ) ?? null;
}
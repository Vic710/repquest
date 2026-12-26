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

export type SkillRoadmapStatus = "unlocked" | "in_progress" | "locked";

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
  const logName = normalizeName(log.exerciseName);
  if (!logName) return false;
  return nodeMatchTokens(node).some((token) => {
    if (token.length < 3) return logName === token;
    return logName.includes(token) || token.includes(logName);
  });
}

function isHoldFocused(node: SkillNode): boolean {
  if (/hold/i.test(node.unlockBenchmark)) return true;
  return (node.targetReps == null || node.targetReps === 0) && (node.targetHoldSeconds ?? 0) > 0;
}

export function bestPerformanceForNode(
  logs: ProgressLogSlice[],
  node: SkillNode,
): { bestReps: number; bestHoldSeconds: number; videoVerified: boolean } {
  const matching = logs.filter((log) => logMatchesSkillNode(log, node));
  let bestReps = 0;
  let bestHoldSeconds = 0;
  let videoVerified = false;
  const hold = isHoldFocused(node);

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
): SkillRoadmapStatus {
  if (masteredNodeIds.includes(node.id)) return "unlocked";
  if (prereqsMet) return "in_progress";
  return "locked";
}

export function progressRatioForNode(
  node: SkillNode,
  bestReps: number,
  bestHoldSeconds: number,
): number {
  const hold = isHoldFocused(node);
  if (hold) {
    const target = node.targetHoldSeconds ?? 1;
    return Math.min(1, bestHoldSeconds / target);
  }
  const target = node.targetReps ?? 1;
  return Math.min(1, bestReps / Math.max(1, target));
}

export function benchmarkLabelForNode(node: SkillNode): string {
  if (isHoldFocused(node) && node.targetHoldSeconds) {
    return `${node.targetHoldSeconds}s hold`;
  }
  if (node.targetReps) {
    return `${node.targetReps} clean reps`;
  }
  return node.unlockBenchmark;
}

export function tutorialMoveForNode(nodeId: string, track: SkillTrack): SkillTutorialMove {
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
    const met = prerequisitesMet(node, masteredNodeIds);
    const status = roadmapStatusForNode(node, masteredNodeIds, met);
    const perf = bestPerformanceForNode(logs, node);
    const progress = progressRatioForNode(node, perf.bestReps, perf.bestHoldSeconds);
    const tutorialMove = tutorialMoveForNode(node.id, track);
    return {
      nodeId: node.id,
      track,
      status,
      benchmarkLabel: benchmarkLabelForNode(node),
      targetReps: node.targetReps ?? null,
      targetHoldSeconds: node.targetHoldSeconds ?? null,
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
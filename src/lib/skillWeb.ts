import { getNode as getCuratedNode } from "@/data/calisthenics-kb";
import { getSkill } from "@/data/skill-tree";
import type { ProgressLogSlice } from "@/lib/progress";
import {
  benchmarkLabelForNode,
  bestPerformanceForNode,
  formMovementForSkillNode,
  getRoadmapEntry,
  progressRatioForNode,
  skillNodeUsesHoldMetric,
  tutorialMoveForNode,
  type SkillRoadmapEntry,
  type SkillRoadmapStatus,
} from "@/lib/skillRoadmap";
import type { SkillNode, SkillTrack } from "@/lib/types";

export const SKILL_WEB_WIDTH = 1000;
/** Extra bottom padding so low nodes (e.g. V-Sit) labels are not clipped. */
export const SKILL_WEB_HEIGHT = 800;

export type SkillWebBranch = SkillTrack | "foundation";

export interface SkillWebNodeDef {
  id: string;
  label: string;
  branch: SkillWebBranch;
  x: number;
  y: number;
  /** Skill-tree node id when present */
  skillId?: string;
  /** Curated KB id for synthetic nodes */
  curatedId?: string;
  extraAliases?: string[];
  holdTarget?: number;
  repTarget?: number;
}

export interface SkillWebEdge {
  from: string;
  to: string;
}

export type SkillWebUnit = "reps" | "seconds";

export interface SkillWebNodeState {
  id: string;
  label: string;
  branch: SkillWebBranch;
  x: number;
  y: number;
  status: SkillRoadmapStatus;
  verified: boolean;
  progress: number;
  currentBest: number;
  target: number;
  unit: SkillWebUnit;
  benchmarkLabel: string;
  skillId: string | null;
  tutorialMove: SkillRoadmapEntry["tutorialMove"];
  formMovementId: SkillRoadmapEntry["formMovementId"];
  prerequisiteIds: string[];
  unlocksNextIds: string[];
}

export interface SkillWebGraph {
  nodes: SkillWebNodeState[];
  edges: SkillWebEdge[];
  nodeById: Map<string, SkillWebNodeState>;
}

export const SKILL_WEB_NODES: SkillWebNodeDef[] = [
  { id: "foundation", label: "Foundation", branch: "foundation", x: 500, y: 380 },
  { id: "web-dead-hang", label: "Dead Hang", branch: "pull", x: 250, y: 420, extraAliases: ["dead hang", "active hang"], holdTarget: 20 },
  { id: "web-scap-pull", label: "Scapular Pulls", branch: "pull", x: 200, y: 340, curatedId: "pull-scapular" },
  { id: "negative-pullup", label: "Negative Pull-Ups", branch: "pull", x: 160, y: 270, skillId: "negative-pullup" },
  { id: "pullup", label: "Pull-Ups", branch: "pull", x: 120, y: 200, skillId: "pullup" },
  {
    id: "web-chest-to-bar",
    label: "Chest-to-Bar",
    branch: "pull",
    x: 80,
    y: 140,
    repTarget: 8,
    extraAliases: ["chest to bar", "chest-to-bar"],
  },
  { id: "web-archer-pull", label: "Archer Pull-Ups", branch: "pull", x: 60, y: 80, extraAliases: ["archer pull"] },
  { id: "web-one-arm-pull", label: "One-Arm Pull-Up", branch: "pull", x: 60, y: 30, extraAliases: ["one arm pull"] },
  { id: "tuck-front-lever", label: "Tuck Front Lever", branch: "pull", x: 220, y: 130, skillId: "tuck-front-lever" },
  { id: "full-front-lever", label: "Front Lever", branch: "pull", x: 280, y: 70, skillId: "full-front-lever" },
  { id: "muscle-up", label: "Muscle-Up", branch: "skills", x: 300, y: 180, skillId: "muscle-up" },
  { id: "incline-pushup", label: "Incline Push-Ups", branch: "push", x: 720, y: 340, skillId: "incline-pushup" },
  { id: "pushup", label: "Push-Ups", branch: "push", x: 780, y: 280, skillId: "pushup" },
  { id: "diamond-pushup", label: "Diamond Push-Ups", branch: "push", x: 840, y: 220, skillId: "diamond-pushup" },
  { id: "pseudo-planche-pushup", label: "Pseudo Planche Push-Ups", branch: "push", x: 900, y: 160, skillId: "pseudo-planche-pushup" },
  { id: "tuck-planche", label: "Tuck Planche", branch: "skills", x: 930, y: 95, skillId: "tuck-planche" },
  { id: "full-planche", label: "Full Planche", branch: "skills", x: 960, y: 40, skillId: "full-planche" },
  { id: "dip", label: "Parallel Bar Dips", branch: "push", x: 820, y: 360, skillId: "dip" },
  { id: "ring-dip", label: "Ring Dips", branch: "push", x: 880, y: 400, skillId: "ring-dip" },
  { id: "web-pike-pushup", label: "Pike Push-Ups", branch: "push", x: 700, y: 250, extraAliases: ["pike push"] },
  { id: "handstand-pushup", label: "Wall Handstand Push-Up", branch: "skills", x: 760, y: 190, skillId: "handstand-pushup" },
  { id: "plank", label: "Plank", branch: "core", x: 500, y: 560, skillId: "plank" },
  { id: "hollow-body", label: "Hollow Body Hold", branch: "core", x: 420, y: 620, skillId: "hollow-body" },
  { id: "knee-raises", label: "Hanging Knee Raises", branch: "core", x: 580, y: 620, skillId: "knee-raises" },
  { id: "leg-raises", label: "Hanging Leg Raises", branch: "core", x: 640, y: 680, skillId: "leg-raises" },
  { id: "web-dragon-flag", label: "Dragon Flag", branch: "core", x: 700, y: 720, extraAliases: ["dragon flag"] },
  { id: "web-tuck-lsit", label: "Tuck L-Sit", branch: "core", x: 460, y: 680, curatedId: "core-lsit", extraAliases: ["tuck l sit"] },
  { id: "lsit", label: "L-Sit", branch: "core", x: 380, y: 720, skillId: "lsit" },
  { id: "vsit", label: "V-Sit", branch: "core", x: 320, y: 740, skillId: "vsit" },
  { id: "air-squat", label: "Bodyweight Squats", branch: "legs", x: 500, y: 150, skillId: "air-squat" },
  { id: "bulgarian-split-squat", label: "Bulgarian Split Squats", branch: "legs", x: 560, y: 110, skillId: "bulgarian-split-squat" },
  { id: "pistol-squat", label: "Pistol Squat", branch: "legs", x: 620, y: 80, skillId: "pistol-squat" },
  { id: "shrimp-squat", label: "Shrimp Squat", branch: "legs", x: 680, y: 55, skillId: "shrimp-squat" },
  { id: "web-dragon-squat", label: "Dragon Squat", branch: "legs", x: 740, y: 35, extraAliases: ["dragon squat"] },
  { id: "wall-handstand", label: "Wall Handstand", branch: "skills", x: 640, y: 430, skillId: "wall-handstand" },
  { id: "freestanding-handstand", label: "Freestanding Handstand", branch: "skills", x: 720, y: 470, skillId: "freestanding-handstand" },
  {
    id: "web-elbow-lever",
    label: "Elbow Lever",
    branch: "skills",
    x: 360,
    y: 480,
    holdTarget: 15,
    extraAliases: ["elbow lever"],
  },
  {
    id: "web-human-flag",
    label: "Human Flag",
    branch: "skills",
    x: 400,
    y: 520,
    holdTarget: 10,
    extraAliases: ["human flag"],
  },
];

export const SKILL_WEB_EDGES: SkillWebEdge[] = [
  { from: "foundation", to: "web-dead-hang" },
  { from: "foundation", to: "incline-pushup" },
  { from: "foundation", to: "plank" },
  { from: "foundation", to: "air-squat" },
  { from: "web-dead-hang", to: "web-scap-pull" },
  { from: "web-scap-pull", to: "negative-pullup" },
  { from: "negative-pullup", to: "pullup" },
  { from: "pullup", to: "web-chest-to-bar" },
  { from: "pullup", to: "web-archer-pull" },
  { from: "web-archer-pull", to: "web-one-arm-pull" },
  { from: "pullup", to: "tuck-front-lever" },
  { from: "hollow-body", to: "tuck-front-lever" },
  { from: "tuck-front-lever", to: "full-front-lever" },
  { from: "pullup", to: "muscle-up" },
  { from: "dip", to: "muscle-up" },
  { from: "incline-pushup", to: "pushup" },
  { from: "pushup", to: "diamond-pushup" },
  { from: "diamond-pushup", to: "pseudo-planche-pushup" },
  { from: "pseudo-planche-pushup", to: "tuck-planche" },
  { from: "tuck-planche", to: "full-planche" },
  { from: "pushup", to: "dip" },
  { from: "dip", to: "ring-dip" },
  { from: "pushup", to: "web-pike-pushup" },
  { from: "web-pike-pushup", to: "handstand-pushup" },
  { from: "plank", to: "hollow-body" },
  { from: "hollow-body", to: "knee-raises" },
  { from: "knee-raises", to: "leg-raises" },
  { from: "leg-raises", to: "web-dragon-flag" },
  { from: "hollow-body", to: "web-tuck-lsit" },
  { from: "web-tuck-lsit", to: "lsit" },
  { from: "lsit", to: "vsit" },
  { from: "air-squat", to: "bulgarian-split-squat" },
  { from: "bulgarian-split-squat", to: "pistol-squat" },
  { from: "pistol-squat", to: "shrimp-squat" },
  { from: "shrimp-squat", to: "web-dragon-squat" },
  { from: "web-pike-pushup", to: "wall-handstand" },
  { from: "hollow-body", to: "wall-handstand" },
  { from: "wall-handstand", to: "freestanding-handstand" },
  { from: "freestanding-handstand", to: "handstand-pushup" },
  { from: "plank", to: "web-elbow-lever" },
  { from: "pseudo-planche-pushup", to: "web-elbow-lever" },
  { from: "tuck-front-lever", to: "web-human-flag" },
  { from: "dip", to: "web-human-flag" },
];

function syntheticSkillNode(def: SkillWebNodeDef): SkillNode {
  const curated = def.curatedId ? getCuratedNode(def.curatedId) : undefined;
  const track: SkillTrack =
    def.branch === "foundation" ? "pull" : (def.branch as SkillTrack);
  const holdTarget = def.holdTarget;
  const repTarget = def.repTarget ?? 8;
  return {
    id: def.skillId ?? def.id,
    track,
    name: def.label,
    shortName: def.label,
    order: 0,
    unlockBenchmark: holdTarget
      ? `Hold ${holdTarget}s`
      : `${repTarget} clean reps`,
    targetSets: 3,
    targetReps: holdTarget ? undefined : repTarget,
    targetHoldSeconds: holdTarget,
    xpPerSet: 50,
    aliases: [
      def.label.toLowerCase(),
      ...(def.extraAliases ?? []),
      ...(curated?.aliases ?? []),
    ],
    formCues: curated?.formCues ?? ["Stay tight and control every rep."],
    commonMistakes: curated?.commonMistakes ?? ["Rushing through the range."],
    regression: curated?.regression ?? "Regress to the prior node on the web.",
    prerequisites: [],
    nextNodeId: null,
  };
}

export function resolveSkillNodeForWeb(def: SkillWebNodeDef): SkillNode | null {
  if (def.id === "foundation") return null;
  if (def.skillId) {
    return getSkill(def.skillId) ?? null;
  }
  if (def.curatedId || def.extraAliases) {
    return syntheticSkillNode(def);
  }
  return syntheticSkillNode(def);
}

function prerequisitesFor(id: string): string[] {
  return SKILL_WEB_EDGES.filter((edge) => edge.to === id).map((edge) => edge.from);
}

function unlocksFor(id: string): string[] {
  return SKILL_WEB_EDGES.filter((edge) => edge.from === id).map((edge) => edge.to);
}

function nodeUnlocked(progress: number, mastered: boolean): boolean {
  return mastered || progress >= 1;
}

/** RPG-style node status: partial reps never show as Locked when prerequisites are irrelevant. */
export function computeSkillWebNodeStatus(input: {
  progress: number;
  mastered: boolean;
  currentBest: number;
  target: number;
  prereqsMet: boolean;
}): SkillRoadmapStatus {
  const { progress, mastered, currentBest, target, prereqsMet } = input;
  const safeTarget = Math.max(1, target);
  if (nodeUnlocked(progress, mastered) || currentBest >= safeTarget) return "unlocked";
  if (currentBest > 0 && currentBest < safeTarget) return "in_progress";
  if (currentBest === 0 && !prereqsMet) return "locked";
  return "available";
}

export function getNextRecommendedNode(graph: SkillWebGraph): SkillWebNodeState | null {
  const candidates = graph.nodes.filter((node) => node.id !== "foundation");
  const inProgress = candidates
    .filter((node) => node.status === "in_progress")
    .sort((a, b) => b.progress - a.progress || a.label.localeCompare(b.label));
  if (inProgress.length > 0) return inProgress[0] ?? null;
  const available = candidates.filter((node) => node.status === "available");
  return available[0] ?? null;
}

type Interim = {
  progress: number;
  status: SkillRoadmapStatus;
  verified: boolean;
  currentBest: number;
  target: number;
  unit: SkillWebUnit;
  benchmarkLabel: string;
  skillNode: SkillNode | null;
  def: SkillWebNodeDef;
  mastered: boolean;
};

export function buildSkillWebGraph(
  logs: ProgressLogSlice[],
  masteredNodeIds: string[] = [],
): SkillWebGraph {
  const interim = new Map<string, Interim>();

  for (const def of SKILL_WEB_NODES) {
    if (def.id === "foundation") {
      interim.set(def.id, {
        progress: 1,
        status: "unlocked",
        verified: false,
        currentBest: 0,
        target: 0,
        unit: "reps",
        benchmarkLabel: "Start here",
        skillNode: null,
        def,
        mastered: true,
      });
      continue;
    }

    const skillNode = resolveSkillNodeForWeb(def);
    const mastered =
      Boolean(def.skillId && masteredNodeIds.includes(def.skillId)) ||
      masteredNodeIds.includes(def.id);
    let progress = 0;
    let verified = false;
    let currentBest = 0;
    let target = 1;
    let unit: SkillWebUnit = "reps";
    let benchmarkLabel = def.label;

    if (def.skillId) {
      const entry = getRoadmapEntry(def.skillId, logs, masteredNodeIds);
      if (entry) {
        progress = entry.progress;
        verified = entry.videoVerified;
        currentBest = entry.targetHoldSeconds ? entry.bestHoldSeconds : entry.bestReps;
        target = entry.targetHoldSeconds ?? entry.targetReps ?? 1;
        unit = entry.targetHoldSeconds ? "seconds" : "reps";
        benchmarkLabel = entry.benchmarkLabel;
      }
    } else if (skillNode) {
      const perf = bestPerformanceForNode(logs, skillNode);
      progress = progressRatioForNode(skillNode, perf.bestReps, perf.bestHoldSeconds);
      verified = perf.videoVerified && progress > 0;
      const hold = skillNodeUsesHoldMetric(skillNode);
      unit = hold ? "seconds" : "reps";
      target = hold
        ? (skillNode.targetHoldSeconds ?? def.holdTarget ?? 30)
        : (skillNode.targetReps ?? def.repTarget ?? 8);
      currentBest = hold ? perf.bestHoldSeconds : perf.bestReps;
      benchmarkLabel = benchmarkLabelForNode(skillNode);
    }

    interim.set(def.id, {
      progress,
      status: "locked",
      verified,
      currentBest,
      target,
      unit,
      benchmarkLabel,
      skillNode,
      def,
      mastered,
    });
  }

  for (const def of SKILL_WEB_NODES) {
    if (def.id === "foundation") continue;
    const row = interim.get(def.id)!;
    const prereqs = prerequisitesFor(def.id).filter((pid) => pid !== "foundation");
    const prereqsMet =
      prereqs.length === 0 ||
      prereqs.every((pid) => {
        const parent = interim.get(pid);
        if (!parent) return false;
        return nodeUnlocked(parent.progress, parent.mastered || parent.status === "unlocked");
      });

    row.status = computeSkillWebNodeStatus({
      progress: row.progress,
      mastered: row.mastered,
      currentBest: row.currentBest,
      target: row.target,
      prereqsMet,
    });
  }

  const nodes: SkillWebNodeState[] = SKILL_WEB_NODES.map((def) => {
    const data = interim.get(def.id)!;
    const track = def.branch;
    const skillNode = data.skillNode;
    const tutorialMove = skillNode
      ? tutorialMoveForNode(skillNode.id, skillNode.track)
      : "pull-up";
    const formMovementId = skillNode
      ? formMovementForSkillNode(skillNode.id, skillNode.track)
      : null;
    return {
      id: def.id,
      label: def.label,
      branch: track,
      x: def.x,
      y: def.y,
      status: data.status,
      verified: data.verified,
      progress: data.progress,
      currentBest: data.currentBest,
      target: data.target,
      unit: data.unit,
      benchmarkLabel: data.benchmarkLabel,
      skillId: def.skillId ?? (skillNode?.id ?? null),
      tutorialMove,
      formMovementId,
      prerequisiteIds: prerequisitesFor(def.id),
      unlocksNextIds: unlocksFor(def.id),
    };
  });

  return {
    nodes,
    edges: SKILL_WEB_EDGES,
    nodeById: new Map(nodes.map((node) => [node.id, node])),
  };
}

export function getRelatedNodeIds(graph: SkillWebGraph, selectedId: string): string[] {
  const related = new Set<string>();
  const ancestors = new Set<string>();
  const stack = [...(graph.nodeById.get(selectedId)?.prerequisiteIds ?? [])];
  while (stack.length) {
    const id = stack.pop()!;
    if (ancestors.has(id)) continue;
    ancestors.add(id);
    related.add(id);
    const node = graph.nodeById.get(id);
    if (node) stack.push(...node.prerequisiteIds);
  }
  for (const child of graph.nodeById.get(selectedId)?.unlocksNextIds ?? []) {
    related.add(child);
  }
  return [...related];
}

export function skillWebIsDag(): boolean {
  const adj = new Map<string, string[]>();
  for (const edge of SKILL_WEB_EDGES) {
    const list = adj.get(edge.from) ?? [];
    list.push(edge.to);
    adj.set(edge.from, list);
  }
  const visiting = new Set<string>();
  const visited = new Set<string>();
  const ids = SKILL_WEB_NODES.map((node) => node.id);

  function dfs(id: string): boolean {
    if (visiting.has(id)) return false;
    if (visited.has(id)) return true;
    visiting.add(id);
    for (const next of adj.get(id) ?? []) {
      if (!dfs(next)) return false;
    }
    visiting.delete(id);
    visited.add(id);
    return true;
  }

  return ids.every((id) => dfs(id));
}

export function roadmapEntryFromWebNode(
  node: SkillWebNodeState,
  logs: ProgressLogSlice[],
  masteredNodeIds: string[],
): SkillRoadmapEntry {
  if (node.skillId) {
    const entry = getRoadmapEntry(node.skillId, logs, masteredNodeIds);
    if (entry) return entry;
  }
  return {
    nodeId: node.skillId ?? node.id,
    track: node.branch === "foundation" ? "pull" : (node.branch as SkillTrack),
    status: node.status,
    benchmarkLabel: node.benchmarkLabel,
    targetReps: node.unit === "reps" ? node.target : null,
    targetHoldSeconds: node.unit === "seconds" ? node.target : null,
    bestReps: node.unit === "reps" ? node.currentBest : 0,
    bestHoldSeconds: node.unit === "seconds" ? node.currentBest : 0,
    progress: node.progress,
    videoVerified: node.verified,
    tutorialMove: node.tutorialMove,
    formMovementId: node.formMovementId,
  };
}
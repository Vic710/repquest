import { CALISTHENICS_KB, getNode } from "@/data/calisthenics-kb";
import { normalizeSearchText, scoreQueryAgainstText } from "@/lib/fuzzySearch";
import type { SkillNode } from "@/lib/types";

function normalize(value: string): string {
  return normalizeSearchText(value);
}

const ID_ALIASES: Record<string, string> = {
  "pull-dead-hang": "pull-dead-hang",
  "pull-australian": "pull-australian",
  "pull-band-assist": "pull-band-assist",
  "pull-floor-row": "pull-floor-row",
  "pull-prone-ytw": "pull-prone-ytw",
  "mob-cat-cow": "core-hollow",
};

const EASIER_FALLBACK_ID: Record<string, string> = {
  "pull-dead-hang": "core-hollow",
  "pull-scapular": "pull-prone-ytw",
  "pull-australian": "pull-floor-row",
  "pull-band-assist": "pull-australian",
  "pull-negatives": "pull-floor-row",
  "pull-ups": "pull-negatives",
  "pull-floor-row": "push-incline",
  "pull-prone-ytw": "core-hollow",
};

export function skillNodeForExercise(exerciseId: string, exerciseName: string): SkillNode | undefined {
  const aliasId = ID_ALIASES[exerciseId] ?? exerciseId;
  const byId = getNode(aliasId);
  if (byId) return byId;

  const nameNorm = normalize(exerciseName);
  const idNorm = normalize(exerciseId);
  const direct = CALISTHENICS_KB.find((node) => {
    if (normalize(node.id) === idNorm) return true;
    if (normalize(node.name) === nameNorm) return true;
    return node.aliases?.some((alias) => normalize(alias) === nameNorm);
  });
  if (direct) return direct;

  const ranked = CALISTHENICS_KB.map((node) => {
    const hay = [node.name, ...(node.aliases ?? [])].join(" ");
    return { node, score: scoreQueryAgainstText(exerciseName, hay, 1) };
  }).filter((entry) => entry.score >= 28);
  ranked.sort((a, b) => b.score - a.score);
  return ranked[0]?.node;
}

export function easierRegressionNode(node: SkillNode): SkillNode | undefined {
  const parent = CALISTHENICS_KB.find((candidate) => candidate.nextNodeId === node.id);
  if (parent) return parent;
  const fallbackId = EASIER_FALLBACK_ID[node.id];
  return fallbackId ? getNode(fallbackId) : undefined;
}
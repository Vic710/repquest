import { CALISTHENICS_KB, getNode } from "@/data/calisthenics-kb";
import type { SkillNode } from "@/lib/types";

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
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

  return CALISTHENICS_KB.find((node) => {
    const nodeNorm = normalize(node.name);
    if (nameNorm.includes(nodeNorm) || nodeNorm.includes(nameNorm)) return true;
    return node.aliases?.some((alias) => {
      const aliasNorm = normalize(alias);
      return nameNorm.includes(aliasNorm) || aliasNorm.includes(nameNorm);
    });
  });
}

export function easierRegressionNode(node: SkillNode): SkillNode | undefined {
  const parent = CALISTHENICS_KB.find((candidate) => candidate.nextNodeId === node.id);
  if (parent) return parent;
  const fallbackId = EASIER_FALLBACK_ID[node.id];
  return fallbackId ? getNode(fallbackId) : undefined;
}
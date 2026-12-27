import { CALISTHENICS_KB } from "@/data/calisthenics-kb";

const KNOWN_SKILL_NODE_IDS = new Set(CALISTHENICS_KB.map((node) => node.id));

export function isKnownSkillNodeId(nodeId: string): boolean {
  return KNOWN_SKILL_NODE_IDS.has(nodeId.trim());
}
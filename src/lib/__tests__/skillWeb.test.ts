import { describe, expect, it } from "vitest";
import {
  SKILL_WEB_EDGES,
  SKILL_WEB_NODES,
  buildSkillWebGraph,
  getRelatedNodeIds,
  skillWebIsDag,
} from "@/lib/skillWeb";
import type { ProgressLogSlice } from "@/lib/progress";

const nodeIds = new Set(SKILL_WEB_NODES.map((node) => node.id));

describe("skillWeb", () => {
  it("has only valid edge endpoints", () => {
    for (const edge of SKILL_WEB_EDGES) {
      expect(nodeIds.has(edge.from)).toBe(true);
      expect(nodeIds.has(edge.to)).toBe(true);
    }
  });

  it("is a strict DAG without cycles", () => {
    expect(skillWebIsDag()).toBe(true);
  });

  it("includes cross-branch prerequisites for muscle-up and front lever", () => {
    const musclePrereqs = SKILL_WEB_EDGES.filter((edge) => edge.to === "muscle-up").map(
      (edge) => edge.from,
    );
    expect(musclePrereqs).toContain("pullup");
    expect(musclePrereqs).toContain("dip");

    const leverPrereqs = SKILL_WEB_EDGES.filter((edge) => edge.to === "tuck-front-lever").map(
      (edge) => edge.from,
    );
    expect(leverPrereqs).toContain("pullup");
    expect(leverPrereqs).toContain("hollow-body");
  });

  it("unlocks nodes from logs and marks verified performance", () => {
    const logs: ProgressLogSlice[] = [
      {
        loggedAt: "2026-12-26T10:00:00.000Z",
        exerciseName: "Pull-Ups",
        reps: 8,
        sets: 1,
        verified: true,
        formScore: 90,
      },
    ];
    const graph = buildSkillWebGraph(logs, ["pullup"]);
    const pull = graph.nodeById.get("pullup");
    expect(pull?.status).toBe("unlocked");
    expect(pull?.verified).toBe(true);
    expect(pull?.currentBest).toBe(8);
    expect(pull?.unit).toBe("reps");
  });

  it("returns ancestors and direct children for a selected node", () => {
    const graph = buildSkillWebGraph([], []);
    const related = getRelatedNodeIds(graph, "muscle-up");
    expect(related).toContain("pullup");
    expect(related).toContain("dip");
  });
});
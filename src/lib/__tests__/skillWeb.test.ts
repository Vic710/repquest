import { describe, expect, it } from "vitest";
import {
  SKILL_WEB_EDGES,
  SKILL_WEB_NODES,
  buildSkillWebGraph,
  computeSkillWebNodeStatus,
  getNextRecommendedNode,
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

  it("locks human flag and elbow lever until real prerequisites (hold targets)", () => {
    const graph = buildSkillWebGraph([], []);
    const human = graph.nodeById.get("web-human-flag");
    const elbow = graph.nodeById.get("web-elbow-lever");
    expect(human?.unit).toBe("seconds");
    expect(human?.target).toBe(10);
    expect(human?.status).toBe("locked");
    expect(elbow?.target).toBe(15);
    expect(elbow?.status).toBe("locked");
    expect(SKILL_WEB_NODES.find((node) => node.id === "ring-dip")?.label).toBe("Ring Dips");
  });

  it("orders pistol before shrimp on the legs branch", () => {
    const pistolIdx = SKILL_WEB_NODES.findIndex((node) => node.id === "pistol-squat");
    const shrimpIdx = SKILL_WEB_NODES.findIndex((node) => node.id === "shrimp-squat");
    expect(pistolIdx).toBeGreaterThan(-1);
    expect(shrimpIdx).toBeGreaterThan(pistolIdx);
    expect(
      SKILL_WEB_EDGES.some((edge) => edge.from === "pistol-squat" && edge.to === "shrimp-squat"),
    ).toBe(true);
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

  it("computes in_progress vs available vs locked status", () => {
    expect(
      computeSkillWebNodeStatus({
        progress: 0.25,
        mastered: false,
        currentBest: 2,
        target: 8,
        prereqsMet: false,
      }),
    ).toBe("in_progress");
    expect(
      computeSkillWebNodeStatus({
        progress: 0,
        mastered: false,
        currentBest: 0,
        target: 8,
        prereqsMet: true,
      }),
    ).toBe("available");
    expect(
      computeSkillWebNodeStatus({
        progress: 0,
        mastered: false,
        currentBest: 0,
        target: 8,
        prereqsMet: false,
      }),
    ).toBe("locked");
    expect(
      computeSkillWebNodeStatus({
        progress: 1,
        mastered: false,
        currentBest: 8,
        target: 8,
        prereqsMet: true,
      }),
    ).toBe("unlocked");
  });

  it("shows partial pull-up reps as in progress, not locked", () => {
    const logs: ProgressLogSlice[] = [
      {
        loggedAt: "2026-12-26T10:00:00.000Z",
        exerciseName: "Pull-Ups",
        reps: 2,
        sets: 1,
        verified: true,
      },
    ];
    const graph = buildSkillWebGraph(logs, []);
    const pull = graph.nodeById.get("pullup");
    expect(pull?.status).toBe("in_progress");
    expect(pull?.verified).toBe(true);
    expect(pull?.currentBest).toBe(2);
  });

  it("picks highest-progress in_progress node, else first available", () => {
    const logs: ProgressLogSlice[] = [
      {
        loggedAt: "2026-12-26T10:00:00.000Z",
        exerciseName: "Pull-Ups",
        reps: 5,
        sets: 1,
      },
    ];
    const graph = buildSkillWebGraph(logs, [
      "negative-pullup",
      "web-scap-pull",
      "web-dead-hang",
    ]);
    const next = getNextRecommendedNode(graph);
    expect(next?.status).toBe("in_progress");
    const inProgress = graph.nodes.filter((node) => node.status === "in_progress");
    const topProgress = Math.max(...inProgress.map((node) => node.progress));
    expect(next?.progress).toBe(topProgress);

    const fresh = buildSkillWebGraph([], []);
    const starter = getNextRecommendedNode(fresh);
    expect(starter?.status).toBe("available");
    expect(starter?.id).toBeTruthy();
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
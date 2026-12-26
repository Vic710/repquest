import { describe, expect, it } from "vitest";
import { getSkill } from "@/data/skill-tree";
import {
  benchmarkLabelForNode,
  bestPerformanceForNode,
  buildRoadmapForTrack,
  coachQuestionForSkillNode,
  formMovementForSkillNode,
  tutorialMoveForNode,
  logMatchesSkillNode,
  progressRatioForNode,
  roadmapStatusForNode,
  skillNodeUsesHoldMetric,
} from "@/lib/skillRoadmap";
import type { ProgressLogSlice } from "@/lib/progress";

const pullup = getSkill("pullup")!;

describe("skillRoadmap", () => {
  it("matches logs by exercise aliases", () => {
    const log: ProgressLogSlice = {
      loggedAt: "2026-12-26T10:00:00.000Z",
      exerciseName: "Pull-Up",
      reps: 6,
      sets: 1,
    };
    expect(logMatchesSkillNode(log, pullup)).toBe(true);
  });

  it("tracks verified status on best rep performance", () => {
    const logs: ProgressLogSlice[] = [
      {
        loggedAt: "2026-12-26T10:00:00.000Z",
        exerciseName: "Pull-Ups",
        reps: 4,
        sets: 1,
        verified: false,
      },
      {
        loggedAt: "2026-12-26T11:00:00.000Z",
        exerciseName: "Pull-Ups",
        reps: 7,
        sets: 1,
        verified: true,
        formScore: 88,
      },
    ];
    const perf = bestPerformanceForNode(logs, pullup);
    expect(perf.bestReps).toBe(7);
    expect(perf.videoVerified).toBe(true);
  });

  it("computes progress toward target reps", () => {
    expect(progressRatioForNode(pullup, 4, 0)).toBe(0.5);
    expect(progressRatioForNode(pullup, 12, 0)).toBe(1);
  });

  it("assigns roadmap statuses from mastery and prerequisites", () => {
    expect(roadmapStatusForNode(pullup, ["pullup"], true)).toBe("unlocked");
    expect(roadmapStatusForNode(pullup, [], true)).toBe("available");
    expect(roadmapStatusForNode(pullup, [], false)).toBe("locked");
    expect(
      roadmapStatusForNode(pullup, [], true, { bestReps: 3, bestHoldSeconds: 0 }),
    ).toBe("in_progress");
  });

  it("builds track entries with form movement handoff when supported", () => {
    const entries = buildRoadmapForTrack("pull", [], ["negative-pullup"]);
    const pull = entries.find((e) => e.nodeId === "pullup");
    expect(pull?.status).toBe("available");
    expect(pull?.formMovementId).toBe("pull-up");
    expect(formMovementForSkillNode("lsit", "core")).toBeNull();
  });

  it("builds a coach question for the selected node", () => {
    const q = coachQuestionForSkillNode(pullup);
    expect(q.toLowerCase()).toContain("pull");
    expect(q).toContain(pullup.unlockBenchmark);
  });

  it("classifies rep skills vs hold skills for labels and targets", () => {
    const repIds = ["negative-pullup", "pullup", "weighted-pullup", "muscle-up"] as const;
    for (const id of repIds) {
      const node = getSkill(id)!;
      expect(skillNodeUsesHoldMetric(node)).toBe(false);
      expect(benchmarkLabelForNode(node)).not.toMatch(/s hold/i);
      expect(benchmarkLabelForNode(node)).toMatch(/reps/i);
    }

    for (const id of ["support-hold", "tuck-front-lever"] as const) {
      const node = getSkill(id)!;
      expect(skillNodeUsesHoldMetric(node)).toBe(true);
      expect(benchmarkLabelForNode(node)).toMatch(/s hold/i);
    }

    const pullEntries = buildRoadmapForTrack("pull", [], []);
    const negative = pullEntries.find((e) => e.nodeId === "negative-pullup");
    expect(negative?.targetReps).toBeGreaterThan(0);
    expect(negative?.targetHoldSeconds).toBeNull();
  });

  it("maps V-Sit animation to L-Sit and front lever to plank hold preview", () => {
    expect(tutorialMoveForNode("vsit", "core")).toBe("l-sit");
    expect(tutorialMoveForNode("full-front-lever", "pull")).toBe("plank");
  });

  it("treats pseudo planche push-ups as rep-based", () => {
    const node = getSkill("pseudo-planche-pushup")!;
    expect(skillNodeUsesHoldMetric(node)).toBe(false);
    expect(benchmarkLabelForNode(node)).toMatch(/8 clean reps/);
    const pushEntries = buildRoadmapForTrack("push", [], []);
    const entry = pushEntries.find((e) => e.nodeId === "pseudo-planche-pushup");
    expect(entry?.targetReps).toBe(8);
    expect(entry?.targetHoldSeconds).toBeNull();
    expect(entry?.benchmarkLabel).not.toMatch(/s hold/i);
  });
});
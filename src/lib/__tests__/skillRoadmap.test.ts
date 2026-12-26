import { describe, expect, it } from "vitest";
import { getSkill } from "@/data/skill-tree";
import {
  bestPerformanceForNode,
  buildRoadmapForTrack,
  coachQuestionForSkillNode,
  formMovementForSkillNode,
  logMatchesSkillNode,
  progressRatioForNode,
  roadmapStatusForNode,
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
    expect(roadmapStatusForNode(pullup, [], true)).toBe("in_progress");
    expect(roadmapStatusForNode(pullup, [], false)).toBe("locked");
  });

  it("builds track entries with form movement handoff when supported", () => {
    const entries = buildRoadmapForTrack("pull", [], ["negative-pullup"]);
    const pull = entries.find((e) => e.nodeId === "pullup");
    expect(pull?.status).toBe("in_progress");
    expect(pull?.formMovementId).toBe("pull-up");
    expect(formMovementForSkillNode("lsit", "core")).toBeNull();
  });

  it("builds a coach question for the selected node", () => {
    const q = coachQuestionForSkillNode(pullup);
    expect(q.toLowerCase()).toContain("pull");
    expect(q).toContain(pullup.unlockBenchmark);
  });
});
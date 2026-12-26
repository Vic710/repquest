import { describe, expect, it } from "vitest";
import { getNode } from "@/data/calisthenics-kb";
import {
  extractJsonObject,
  heuristicSetParse,
  normalizeSetResult,
} from "@/lib/parse";

describe("extractJsonObject", () => {
  it("reads fenced JSON from a model reply", () => {
    const parsed = extractJsonObject('```json\n{"reps":8,"sets":1}\n```');
    expect(parsed).toEqual({ reps: 8, sets: 1 });
  });
});

describe("heuristicSetParse", () => {
  it("parses reps from a Hinglish pull-up log", () => {
    const node = getNode("pull-ups");
    expect(node).toBeDefined();
    const parsed = heuristicSetParse(
      "aaj 8 pull ups kiye, last 2 reps mein kipping ho gayi",
      node!,
    );
    expect(parsed.reps).toBe(8);
    expect(parsed.exercise).toBe("Clean Pull-Ups");
  });
});

describe("normalizeSetResult", () => {
  it("fills missing model fields from the heuristic parser", () => {
    const node = getNode("pull-ups")!;
    const result = normalizeSetResult(
      { coachCue: "Dead hang before every rep." },
      "Completed 8 pull ups",
      node,
      120,
      "sarvam-105b-conversations",
      ["pull-ups"],
    );
    expect(result.kind).toBe("set");
    expect(result.reps).toBe(8);
    expect(result.coachCue).toContain("Dead hang");
    expect(result.matchedNodeId).toBe("pull-ups");
  });

  it("never leaves questDelta at 0 for a valid set log", () => {
    const node = getNode("pull-ups")!;
    const result = normalizeSetResult(
      { sets: 1, reps: 8, questDelta: 0, coachCue: "Dead hang." },
      "Completed 8 pull ups",
      node,
      80,
      "sarvam-105b-conversations",
      ["pull-ups"],
    );
    expect(result.questDelta).toBeGreaterThanOrEqual(1);
  });
});

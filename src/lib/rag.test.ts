import { describe, expect, it } from "vitest";
import { detectCoachMode, retrieveNodes } from "@/lib/rag";

describe("retrieveNodes", () => {
  it("matches a Hinglish pull-up set log to the pull-up node", () => {
    const nodes = retrieveNodes("aaj 8 pull ups kiye, last 2 reps mein kipping ho gayi");
    expect(nodes[0]?.id).toBe("pull-ups");
  });

  it("matches diamond push-ups", () => {
    const nodes = retrieveNodes("Completed 3x10 diamond push-ups clean");
    expect(nodes.some((node) => node.id === "push-diamond")).toBe(true);
  });

  it("pins a selected skill-tree node for doubt solving", () => {
    const nodes = retrieveNodes("How should my shoulders feel?", 3, "core-lsit");
    expect(nodes[0]?.id).toBe("core-lsit");
  });
});

describe("detectCoachMode", () => {
  it("treats a counted set as a log", () => {
    expect(detectCoachMode("Aaj 8 pull ups kiye, last 2 mein kipping hui")).toBe("set");
  });

  it("treats a form question as a doubt", () => {
    expect(detectCoachMode("Why do my pull-ups turn into kips?")).toBe("doubt");
  });
});

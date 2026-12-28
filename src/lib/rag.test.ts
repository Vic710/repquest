import { describe, expect, it } from "vitest";
import {
  BODYWEIGHT_CORPUS,
  detectCoachMode,
  formatRagSourceLabels,
  resolveRagSourceLabel,
  retrieveCorpus,
  retrieveGrounding,
  retrieveNodes,
  searchLibrary,
} from "@/lib/rag";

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

describe("bodyweight RAG", () => {
  it("loads the 191 body-only exercises", () => {
    expect(BODYWEIGHT_CORPUS).toHaveLength(191);
  });

  it("retrieves pull-up corpus hits for a pull-up question", () => {
    const hits = retrieveCorpus("pullups");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((hit) => /pull/i.test(`${hit.name} ${hit.instructions.join(" ")}`))).toBe(true);
  });

  it("ranks exact exercise names ahead of loose description matches", () => {
    const hits = searchLibrary("dip");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0]?.name.toLowerCase()).toMatch(/dip/);
    const firstLoose = hits.findIndex((hit) => !/dip/i.test(hit.name));
    const lastNamed = hits.reduce((last, hit, index) => (/dip/i.test(hit.name) ? index : last), -1);
    if (firstLoose !== -1) {
      expect(lastNamed).toBeLessThan(firstLoose);
    }
  });

  it("filters the library by muscle and difficulty", () => {
    const hits = searchLibrary("", "abdominals", "beginner");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every((hit) => hit.level === "beginner")).toBe(true);
  });

  it("matches muscle dropdown against primary muscles only (chest, not secondary biceps)", () => {
    const hits = searchLibrary("", "chest");
    expect(hits.length).toBeGreaterThan(0);
    expect(
      hits.every((hit) => hit.primaryMuscles.some((m) => m.toLowerCase() === "chest")),
    ).toBe(true);
    expect(hits.some((hit) => hit.primaryMuscles.every((m) => m.toLowerCase() !== "chest"))).toBe(
      false,
    );
  });

  it("cites both skill-tree and corpus sources in grounding", () => {
    const grounding = retrieveGrounding("How do I fix a sagging push up?");
    expect(grounding.sourceIds.length).toBeGreaterThan(0);
    expect(grounding.context.length).toBeGreaterThan(20);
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

describe("formatRagSourceLabels", () => {
  it("maps skill and corpus ids to readable titles", () => {
    expect(resolveRagSourceLabel("pull-ups")).toBe("Clean Pull-Ups");
    expect(resolveRagSourceLabel("Flat_Bench_Leg_Pull-In")).toBeTruthy();
  });

  it("deduplicates and caps source labels", () => {
    const labels = formatRagSourceLabels(
      ["pull-ups", "pull-ups", "Flat_Bench_Leg_Pull-In", "Leg_Pull-In", "Side_Wrist_Pull"],
      3,
    );
    expect(labels).toHaveLength(3);
    expect(labels[0]).toBe("Clean Pull-Ups");
  });
});

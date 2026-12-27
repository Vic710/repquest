import { describe, expect, it } from "vitest";
import { BODYWEIGHT_CORPUS, searchLibrary } from "@/lib/rag";
import {
  compactSearchText,
  fuzzyRank,
  normalizeSearchText,
  prepareQueryTokens,
  scoreTokenAgainstText,
} from "@/lib/fuzzySearch";

describe("normalizeSearchText", () => {
  it("treats hyphens, spaces, and apostrophes as equivalent", () => {
    expect(normalizeSearchText("Push-Up")).toBe("push up");
    expect(normalizeSearchText("pushup")).toBe("pushup");
    expect(compactSearchText("push up")).toBe("pushup");
    expect(compactSearchText("L-Sit")).toBe("lsit");
  });
});

describe("calisthenics shorthand aliases", () => {
  it("expands hspu and lsit tokens", () => {
    const hspu = prepareQueryTokens("hspu");
    expect(hspu.some((t) => t.includes("handstand"))).toBe(true);
    const lsit = prepareQueryTokens("lsit");
    expect(lsit).toContain("lsit");
    expect(lsit).toContain("l sit");
  });

  it("matches shorthand against skill names", () => {
    expect(scoreTokenAgainstText("hspu", "Handstand Push-Up")).toBeGreaterThanOrEqual(68);
    expect(scoreTokenAgainstText("mu", "Muscle-Up")).toBeGreaterThanOrEqual(60);
    expect(scoreTokenAgainstText("fl", "Front Lever")).toBeGreaterThanOrEqual(60);
  });
});

describe("typo tolerance", () => {
  it("matches common exercise typos", () => {
    expect(scoreTokenAgainstText("psuhup", "Push-Up")).toBeGreaterThanOrEqual(28);
    expect(scoreTokenAgainstText("pistl", "Pistol Squat")).toBeGreaterThanOrEqual(28);
    expect(scoreTokenAgainstText("handstnd", "Handstand")).toBeGreaterThanOrEqual(28);
    expect(scoreTokenAgainstText("calistenics", "Calisthenics")).toBeGreaterThanOrEqual(28);
  });

  it("rejects unrelated noise", () => {
    expect(scoreTokenAgainstText("xyzqwerty", "Push-Up")).toBe(0);
    expect(scoreTokenAgainstText("zz", "Pull-Up")).toBe(0);
  });
});

describe("multi-token out-of-order queries", () => {
  const items = [
    { name: "Pistol Squat" },
    { name: "Pull-Up" },
    { name: "Air Squat" },
  ];

  it("matches pistol squat from reversed words", () => {
    const hits = fuzzyRank(items, "squat pistol", {
      getFields: (item) => [{ text: item.name, weight: 1 }],
      minScore: 28,
    });
    expect(hits[0]?.item.name).toBe("Pistol Squat");
  });

  it("matches pull-up from out-of-order tokens", () => {
    const hits = fuzzyRank(items, "up pull", {
      getFields: (item) => [{ text: item.name, weight: 1 }],
      minScore: 28,
    });
    expect(hits[0]?.item.name).toBe("Pull-Up");
  });
});

describe("ranking", () => {
  const corpus = [
    { id: "a", name: "Dip" },
    { id: "b", name: "Bench Dip" },
    { id: "c", name: "Plank" },
  ];

  it("ranks exact name matches ahead of loose hits", () => {
    const hits = fuzzyRank(corpus, "dip", {
      getFields: (item) => [{ text: item.name, weight: 1.25 }],
      minScore: 28,
    });
    expect(hits[0]?.item.name.toLowerCase()).toMatch(/^dip$/);
  });
});

describe("searchLibrary integration", () => {
  it("matches pushup variants to push-ups in the corpus", () => {
    const hits = searchLibrary("pushup");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.some((h) => /push/i.test(h.name))).toBe(true);
  });

  it("matches lsit shorthand to L-Sit skill names", () => {
    expect(scoreTokenAgainstText("lsit", "L-Sit")).toBeGreaterThanOrEqual(90);
    expect(scoreTokenAgainstText("lsit", "Tuck L-Sit Hold")).toBeGreaterThanOrEqual(60);
  });

  it("loads corpus for sanity", () => {
    expect(BODYWEIGHT_CORPUS.length).toBeGreaterThan(100);
  });
});
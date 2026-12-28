import { describe, expect, it } from "vitest";
import {
  dedupeSourceChipsByName,
  dedupeSourceLabelStrings,
  normalizeSourceChipKey,
} from "@/lib/sourceChipDedupe";

describe("normalizeSourceChipKey", () => {
  it("collapses spacing and case", () => {
    expect(normalizeSourceChipKey("Push-Ups")).toBe(normalizeSourceChipKey("push ups"));
  });
});

describe("dedupeSourceChipsByName", () => {
  it("drops duplicate exercise names", () => {
    const items = dedupeSourceChipsByName([
      { id: "a", name: "Push-Ups" },
      { id: "b", name: "push-ups" },
      { id: "c", name: "Pull-Ups" },
    ]);
    expect(items).toHaveLength(2);
    expect(items.map((i) => i.name)).toEqual(["Push-Ups", "Pull-Ups"]);
  });
});

describe("dedupeSourceLabelStrings", () => {
  it("dedupes label strings", () => {
    expect(dedupeSourceLabelStrings(["Push-Ups", "PUSH UPS", "Squat"])).toEqual([
      "Push-Ups",
      "Squat",
    ]);
  });
});
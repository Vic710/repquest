import { describe, expect, it } from "vitest";
import { detectLanguageLocally } from "@/lib/autoLanguageMirror";

describe("autoLanguageMirror", () => {
  it("detects Hindi from Devanagari text locally", () => {
    expect(detectLanguageLocally("आज दस पुल अप किए")).toBe("hi-IN");
  });

  it("falls back to en-IN for plain English gym text", () => {
    expect(detectLanguageLocally("8 pull ups clean")).toBe("en-IN");
  });
});
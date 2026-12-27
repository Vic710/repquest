import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const REMOVED_PLAYGROUND_HEADINGS = ["Auto Language ID", "1-tap Script Toggle"] as const;

describe("SarvamStudioPanel streamlined AI Tools", () => {
  const source = readFileSync("src/components/SarvamStudioPanel.tsx", "utf8");

  it("drops standalone LID and script playground sections", () => {
    for (const heading of REMOVED_PLAYGROUND_HEADINGS) {
      expect(source).not.toContain(heading);
    }
    expect(source).not.toContain("/api/sarvam/lid");
    expect(source).not.toContain("/api/sarvam/transliterate");
  });

  it("keeps vision scan and voice clone plus start workout CTA", () => {
    expect(source).toContain("Whiteboard & PDF workout scanner");
    expect(source).toContain("Custom coach voice cloner");
    expect(source).toContain("Start scanned workout");
    expect(source).not.toContain("Powered by Sarvam AI");
  });
});
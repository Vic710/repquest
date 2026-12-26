import { describe, expect, it } from "vitest";
import { liveFaultCueText } from "@/components/FormChecker";

describe("liveFaultCueText", () => {
  it("maps pull-up incomplete pull to a specific chin-over-bar cue", () => {
    expect(
      liveFaultCueText("pull-up", "Incomplete pull: chin not over the bar yet."),
    ).toBe("Pull higher — drive your chin over the bar!");
  });

  it("does not fall through to the generic reset overlay message for that fault", () => {
    const cue = liveFaultCueText("pull-up", "Incomplete pull: chin not over the bar yet.");
    expect(cue).not.toContain("Reset your form");
  });
});
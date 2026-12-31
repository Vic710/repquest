import { describe, expect, it } from "vitest";
import { DEFAULT_RELEASE_ANSWERS } from "@/lib/releaseOnboarding";
import {
  buildChecklist,
  hangInterstitial,
  milestoneForGoal,
  skillPathForGoal,
  teaserWeeks,
} from "@/lib/releaseFunnelModel";

describe("release funnel model", () => {
  it("writes checklist lines from the athlete's answers", () => {
    const lines = buildChecklist(
      { ...DEFAULT_RELEASE_ANSWERS, otherSports: ["mma"], equipment: ["parallettes"] },
      "Hinglish",
    );
    expect(lines[0]).toContain("8 push-ups");
    expect(lines[0]).toContain("0 pull-ups");
    expect(lines.some((line) => line.includes("mma"))).toBe(true);
    expect(lines.some((line) => line.includes("parallettes"))).toBe(true);
  });

  it("softens the hang interstitial instead of promising a date", () => {
    const copy = hangInterstitial(DEFAULT_RELEASE_ANSWERS);
    expect(copy.title).toContain("15s hang");
    expect(copy.body.toLowerCase()).toContain("not promises");
  });

  it("builds a graded skill path and locks later teaser weeks", () => {
    const path = skillPathForGoal(DEFAULT_RELEASE_ANSWERS);
    expect(path.at(-1)?.name).toBe("Pull-up");
    expect(path[0]?.grade).toBeTruthy();
    const weeks = teaserWeeks(DEFAULT_RELEASE_ANSWERS);
    expect(weeks[0]?.locked).toBe(false);
    expect(weeks[1]?.locked).toBe(true);
    expect(milestoneForGoal(DEFAULT_RELEASE_ANSWERS).note).toContain("not a guaranteed date");
  });
});

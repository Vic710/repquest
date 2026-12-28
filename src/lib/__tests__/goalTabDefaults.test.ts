import { describe, expect, it } from "vitest";
import { resolveGoalTabDefaults } from "@/lib/goalTabDefaults";

describe("resolveGoalTabDefaults", () => {
  it("maps pull-up goals to pull-up defaults", () => {
    expect(
      resolveGoalTabDefaults({ resolutionGoal: "first-10-pullups" }).formMovementId,
    ).toBe("pull-up");
    expect(resolveGoalTabDefaults({ resolutionGoal: "first-10-pullups" }).skillId).toBe(
      "pullup",
    );
  });

  it("maps push-up strength to push-up defaults", () => {
    const d = resolveGoalTabDefaults({ resolutionGoal: "50-pushups" });
    expect(d.formMovementId).toBe("push-up");
    expect(d.skillWebNodeId).toBe("pushup");
    expect(d.track).toBe("push");
  });

  it("maps daily consistency focus to squat form and push skill node", () => {
    const d = resolveGoalTabDefaults({
      resolutionGoal: "50-pushups",
      primaryFocus: "daily_consistency",
    });
    expect(d.formMovementId).toBe("squat");
    expect(d.skillId).toBe("pushup");
  });

  it("maps muscle-up goals to muscle-up web node", () => {
    const d = resolveGoalTabDefaults({ resolutionGoal: "first-muscle-up" });
    expect(d.skillWebNodeId).toBe("muscle-up");
    expect(d.track).toBe("skills");
  });

  it("maps handstand goals to wall handstand", () => {
    const d = resolveGoalTabDefaults({ resolutionGoal: "handstand-core" });
    expect(d.formMovementId).toBe("pike-push-up");
    expect(d.skillWebNodeId).toBe("wall-handstand");
  });
});
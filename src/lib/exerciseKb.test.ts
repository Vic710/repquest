import { describe, expect, it } from "vitest";
import { easierRegressionNode, skillNodeForExercise } from "@/lib/exerciseKb";

describe("exerciseKb", () => {
  it("resolves plan exercise ids and display names", () => {
    expect(skillNodeForExercise("pull-dead-hang", "Active Dead Hang")?.id).toBe("pull-dead-hang");
    expect(skillNodeForExercise("pull-australian", "Australian Rows")?.id).toBe("pull-australian");
    expect(skillNodeForExercise("unknown", "Australian Rows")?.id).toBe("pull-floor-row");
  });

  it("finds an easier regression for bar and floor progressions", () => {
    const hang = skillNodeForExercise("pull-dead-hang", "Active Dead Hang");
    const rows = skillNodeForExercise("pull-australian", "Australian Rows");
    expect(hang && easierRegressionNode(hang)?.id).toBe("core-hollow");
    expect(rows && easierRegressionNode(rows)?.id).toBe("pull-floor-row");
  });
});
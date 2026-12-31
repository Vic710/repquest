import { describe, expect, it } from "vitest";
import { SKILL_WEB_NODES } from "@/lib/skillWeb";
import {
  DEFAULT_HEIGHT_CM,
  DEFAULT_WEIGHT_KG,
  SKILL_GRADES,
  SKILL_WEB_BASE_GRADES,
  bodyLoadFactor,
  gradeForSkill,
  leverageGradeSteps,
  resolveBodyMetrics,
} from "@/lib/skillGrades";

describe("skill grades", () => {
  it("assigns an A to H+ grade to every Skill Web node", () => {
    for (const node of SKILL_WEB_NODES) {
      const base = SKILL_WEB_BASE_GRADES[node.id];
      expect(base, node.id).toBeDefined();
      expect(SKILL_GRADES).toContain(base!.grade);
    }
  });

  it("uses 170 cm and 70 kg when height or weight is missing", () => {
    expect(resolveBodyMetrics(null)).toEqual({
      heightCm: DEFAULT_HEIGHT_CM,
      weightKg: DEFAULT_WEIGHT_KG,
      usedDefaultHeight: true,
      usedDefaultWeight: true,
    });
    expect(resolveBodyMetrics({ heightCm: 182, weightKg: null }).weightKg).toBe(
      DEFAULT_WEIGHT_KG,
    );
  });

  it("keeps reference-size grades unchanged", () => {
    const grade = gradeForSkill("full-front-lever", {
      heightCm: DEFAULT_HEIGHT_CM,
      weightKg: DEFAULT_WEIGHT_KG,
    });
    expect(grade.effectiveGrade).toBe(grade.baseGrade);
    expect(grade.adjusted).toBe(false);
  });

  it("makes leverage skills harder for taller or heavier athletes", () => {
    const heavier = gradeForSkill("full-front-lever", { heightCm: 188, weightKg: 92 });
    const reference = gradeForSkill("full-front-lever", {
      heightCm: DEFAULT_HEIGHT_CM,
      weightKg: DEFAULT_WEIGHT_KG,
    });
    expect(heavier.leverageDependent).toBe(true);
    expect(heavier.steps).toBeGreaterThan(0);
    expect(SKILL_GRADES.indexOf(heavier.effectiveGrade)).toBeGreaterThan(
      SKILL_GRADES.indexOf(reference.effectiveGrade),
    );

    const oneArm = gradeForSkill("web-one-arm-pull", { heightCm: 190, weightKg: 95 });
    expect(oneArm.adjusted).toBe(true);
  });

  it("does not change non-leverage skills when body size changes", () => {
    const squat = gradeForSkill("air-squat", { heightCm: 190, weightKg: 100 });
    expect(squat.leverageDependent).toBe(false);
    expect(squat.effectiveGrade).toBe(squat.baseGrade);
  });

  it("eases leverage skills slightly for a much smaller athlete", () => {
    expect(bodyLoadFactor({ heightCm: 155, weightKg: 52 })).toBeLessThan(0.84);
    expect(leverageGradeSteps({ heightCm: 155, weightKg: 52 })).toBe(-1);
    const lever = gradeForSkill("tuck-front-lever", { heightCm: 155, weightKg: 52 });
    expect(lever.steps).toBe(-1);
  });
});

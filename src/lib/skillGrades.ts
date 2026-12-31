export const SKILL_GRADES = [
  "A",
  "A+",
  "B",
  "B+",
  "C",
  "C+",
  "D",
  "D+",
  "E",
  "E+",
  "F",
  "F+",
  "G",
  "G+",
  "H",
  "H+",
] as const;

export type SkillGrade = (typeof SKILL_GRADES)[number];

export const DEFAULT_HEIGHT_CM = 170;
export const DEFAULT_WEIGHT_KG = 70;

export interface BodyMetrics {
  heightCm: number | null;
  weightKg: number | null;
}

export interface ResolvedBodyMetrics {
  heightCm: number;
  weightKg: number;
  usedDefaultHeight: boolean;
  usedDefaultWeight: boolean;
}

export interface SkillGradeInfo {
  baseGrade: SkillGrade;
  effectiveGrade: SkillGrade;
  leverageDependent: boolean;
  adjusted: boolean;
  steps: number;
}

/** Base grades for Skill Web nodes. Original RepQuest scale, not imported. */
export const SKILL_WEB_BASE_GRADES: Record<
  string,
  { grade: SkillGrade; leverageDependent: boolean }
> = {
  foundation: { grade: "A", leverageDependent: false },
  "incline-pushup": { grade: "A", leverageDependent: false },
  "air-squat": { grade: "A", leverageDependent: false },
  plank: { grade: "A", leverageDependent: false },
  "web-dead-hang": { grade: "A+", leverageDependent: true },
  "web-scap-pull": { grade: "A+", leverageDependent: false },
  "negative-pullup": { grade: "B", leverageDependent: true },
  pushup: { grade: "B", leverageDependent: false },
  "knee-raises": { grade: "B", leverageDependent: false },
  "hollow-body": { grade: "B", leverageDependent: false },
  "bulgarian-split-squat": { grade: "B+", leverageDependent: false },
  dip: { grade: "C", leverageDependent: true },
  pullup: { grade: "C", leverageDependent: true },
  "web-pike-pushup": { grade: "C", leverageDependent: false },
  "diamond-pushup": { grade: "C", leverageDependent: false },
  "wall-handstand": { grade: "C+", leverageDependent: false },
  "web-tuck-lsit": { grade: "C+", leverageDependent: false },
  "leg-raises": { grade: "D", leverageDependent: true },
  "web-chest-to-bar": { grade: "D", leverageDependent: true },
  "tuck-front-lever": { grade: "D", leverageDependent: true },
  "pseudo-planche-pushup": { grade: "D", leverageDependent: true },
  "pistol-squat": { grade: "D", leverageDependent: false },
  lsit: { grade: "D+", leverageDependent: true },
  "ring-dip": { grade: "D+", leverageDependent: true },
  "web-archer-pull": { grade: "E", leverageDependent: true },
  "freestanding-handstand": { grade: "E", leverageDependent: false },
  "tuck-planche": { grade: "E", leverageDependent: true },
  "muscle-up": { grade: "E+", leverageDependent: true },
  "shrimp-squat": { grade: "E+", leverageDependent: false },
  "web-dragon-squat": { grade: "F", leverageDependent: false },
  vsit: { grade: "F", leverageDependent: true },
  "web-elbow-lever": { grade: "F", leverageDependent: true },
  "handstand-pushup": { grade: "F", leverageDependent: true },
  "web-dragon-flag": { grade: "F+", leverageDependent: true },
  "full-front-lever": { grade: "G+", leverageDependent: true },
  "web-human-flag": { grade: "G+", leverageDependent: true },
  "web-one-arm-pull": { grade: "H", leverageDependent: true },
  "full-planche": { grade: "H+", leverageDependent: true },
};

const SKILL_TREE_EXTRA_GRADES: Record<
  string,
  { grade: SkillGrade; leverageDependent: boolean }
> = {
  "support-hold": { grade: "B+", leverageDependent: false },
  "assisted-pistol": { grade: "C+", leverageDependent: false },
  "lsit-pullup": { grade: "D+", leverageDependent: true },
  "weighted-pullup": { grade: "E", leverageDependent: true },
  "adv-tuck-front-lever": { grade: "E", leverageDependent: true },
  "adv-tuck-planche": { grade: "F", leverageDependent: true },
  "straddle-front-lever": { grade: "G", leverageDependent: true },
  "straddle-planche": { grade: "H", leverageDependent: true },
  manna: { grade: "H+", leverageDependent: true },
};

export function isSkillGrade(value: unknown): value is SkillGrade {
  return SKILL_GRADES.includes(value as SkillGrade);
}

export function gradeIndex(grade: SkillGrade): number {
  return SKILL_GRADES.indexOf(grade);
}

export function gradeFromIndex(index: number): SkillGrade {
  const clamped = Math.max(0, Math.min(SKILL_GRADES.length - 1, Math.round(index)));
  return SKILL_GRADES[clamped]!;
}

export function clampHeightCm(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n);
  if (rounded < 120 || rounded > 220) return null;
  return rounded;
}

export function clampWeightKg(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return null;
  const rounded = Math.round(n * 10) / 10;
  if (rounded < 35 || rounded > 180) return null;
  return rounded;
}

export function resolveBodyMetrics(input?: Partial<BodyMetrics> | null): ResolvedBodyMetrics {
  const height = clampHeightCm(input?.heightCm ?? null);
  const weight = clampWeightKg(input?.weightKg ?? null);
  return {
    heightCm: height ?? DEFAULT_HEIGHT_CM,
    weightKg: weight ?? DEFAULT_WEIGHT_KG,
    usedDefaultHeight: height == null,
    usedDefaultWeight: weight == null,
  };
}

/**
 * Combined size load vs a 170 cm / 70 kg reference.
 * Height uses a gentle lever term; mass uses a strength-to-weight term.
 */
export function bodyLoadFactor(metrics?: Partial<BodyMetrics> | null): number {
  const resolved = resolveBodyMetrics(metrics);
  const heightTerm = resolved.heightCm / DEFAULT_HEIGHT_CM;
  const massTerm = resolved.weightKg / DEFAULT_WEIGHT_KG;
  return heightTerm * 0.4 + massTerm * 0.6;
}

export function leverageGradeSteps(metrics?: Partial<BodyMetrics> | null): number {
  const load = bodyLoadFactor(metrics);
  if (load >= 1.22) return 2;
  if (load >= 1.08) return 1;
  if (load <= 0.84) return -1;
  return 0;
}

export function baseGradeForSkill(skillId: string): {
  grade: SkillGrade;
  leverageDependent: boolean;
} {
  return (
    SKILL_WEB_BASE_GRADES[skillId] ??
    SKILL_TREE_EXTRA_GRADES[skillId] ?? { grade: "C", leverageDependent: false }
  );
}

export function gradeForSkill(
  skillId: string,
  metrics?: Partial<BodyMetrics> | null,
): SkillGradeInfo {
  const base = baseGradeForSkill(skillId);
  const steps = base.leverageDependent ? leverageGradeSteps(metrics) : 0;
  const effectiveGrade = gradeFromIndex(gradeIndex(base.grade) + steps);
  return {
    baseGrade: base.grade,
    effectiveGrade,
    leverageDependent: base.leverageDependent,
    adjusted: effectiveGrade !== base.grade,
    steps,
  };
}

export function formatBodyMetricsLabel(metrics?: Partial<BodyMetrics> | null): string {
  const resolved = resolveBodyMetrics(metrics);
  const height = resolved.usedDefaultHeight
    ? `${resolved.heightCm} cm default`
    : `${resolved.heightCm} cm`;
  const weight = resolved.usedDefaultWeight
    ? `${resolved.weightKg} kg default`
    : `${resolved.weightKg} kg`;
  return `${height} · ${weight}`;
}

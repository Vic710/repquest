import type { ExercisePrSummary } from "@/lib/progress";

export const STRENGTH_TIERS = [
  "Beginner",
  "Novice",
  "Intermediate",
  "Advanced",
  "Elite",
] as const;

export type StrengthTier = (typeof STRENGTH_TIERS)[number];

export type StrengthStandardId =
  | "push-ups"
  | "pull-ups"
  | "squats"
  | "dips"
  | "plank"
  | "l-sit";

export interface StrengthStandardDef {
  id: StrengthStandardId;
  label: string;
  kind: "reps" | "hold";
  /** Minimum metric to qualify for each tier index (same order as STRENGTH_TIERS). */
  thresholds: [number, number, number, number, number];
  match: (exerciseName: string) => boolean;
}

function norm(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function matchesAny(name: string, tokens: string[]): boolean {
  const n = norm(name);
  return tokens.some((token) => n.includes(token) || token.includes(n));
}

export const STRENGTH_STANDARDS: StrengthStandardDef[] = [
  {
    id: "push-ups",
    label: "Push-ups",
    kind: "reps",
    thresholds: [5, 15, 25, 40, 60],
    match: (name) => matchesAny(name, ["push up", "push-up", "pushup"]),
  },
  {
    id: "pull-ups",
    label: "Pull-ups",
    kind: "reps",
    thresholds: [1, 5, 10, 15, 25],
    match: (name) => matchesAny(name, ["pull up", "pull-up", "pullup", "chin up"]),
  },
  {
    id: "squats",
    label: "Squats",
    kind: "reps",
    thresholds: [20, 40, 60, 80, 100],
    match: (name) => matchesAny(name, ["squat", "air squat"]),
  },
  {
    id: "dips",
    label: "Dips",
    kind: "reps",
    thresholds: [3, 8, 15, 25, 40],
    match: (name) => matchesAny(name, ["dip", "parallel bar"]),
  },
  {
    id: "plank",
    label: "Plank",
    kind: "hold",
    thresholds: [30, 60, 120, 180, 300],
    match: (name) => matchesAny(name, ["plank"]),
  },
  {
    id: "l-sit",
    label: "L-sit",
    kind: "hold",
    thresholds: [5, 10, 20, 30, 45],
    match: (name) => matchesAny(name, ["l sit", "l-sit", "lsit"]),
  },
];

export function metricForStandard(
  standard: StrengthStandardDef,
  pr: ExercisePrSummary,
): number {
  return standard.kind === "hold" ? pr.bestHoldSeconds : pr.bestSetReps;
}

export function tierIndexForMetric(
  metric: number,
  thresholds: readonly number[],
): number {
  let index = 0;
  for (let i = 0; i < thresholds.length; i += 1) {
    if (metric >= thresholds[i]) index = i;
  }
  return index;
}

export function tierForMetric(
  metric: number,
  thresholds: readonly number[],
): StrengthTier {
  return STRENGTH_TIERS[tierIndexForMetric(metric, thresholds)];
}

export function progressWithinTier(
  metric: number,
  thresholds: readonly number[],
  tierIndex: number,
): number {
  const floor = thresholds[tierIndex] ?? 0;
  const ceiling = thresholds[tierIndex + 1];
  if (ceiling == null) return 1;
  if (metric <= floor) return 0;
  return Math.min(1, (metric - floor) / (ceiling - floor));
}

export function gapToNextTier(
  metric: number,
  thresholds: readonly number[],
  tierIndex: number,
): { nextTier: StrengthTier | null; gap: number | null } {
  if (tierIndex >= thresholds.length - 1) {
    return { nextTier: null, gap: null };
  }
  const nextIndex = tierIndex + 1;
  const nextThreshold = thresholds[nextIndex];
  return {
    nextTier: STRENGTH_TIERS[nextIndex],
    gap: Math.max(0, nextThreshold - metric),
  };
}

export interface StrengthStandardResult {
  standard: StrengthStandardDef;
  tier: StrengthTier;
  tierIndex: number;
  metric: number;
  tierProgress: number;
  nextTier: StrengthTier | null;
  gap: number | null;
  verifiedPr: boolean;
}

export function prMatchesStandard(pr: ExercisePrSummary, standard: StrengthStandardDef): boolean {
  return standard.match(pr.exerciseName);
}

export function buildStrengthStandardResults(
  prBoard: ExercisePrSummary[],
): StrengthStandardResult[] {
  const results: StrengthStandardResult[] = [];

  for (const standard of STRENGTH_STANDARDS) {
    const pr = prBoard.find((row) => prMatchesStandard(row, standard));
    if (!pr) continue;
    const metric = metricForStandard(standard, pr);
    if (metric <= 0) continue;
    const tierIndex = tierIndexForMetric(metric, standard.thresholds);
    const { nextTier, gap } = gapToNextTier(metric, standard.thresholds, tierIndex);
    results.push({
      standard,
      tier: STRENGTH_TIERS[tierIndex],
      tierIndex,
      metric,
      tierProgress: progressWithinTier(metric, standard.thresholds, tierIndex),
      nextTier,
      gap,
      verifiedPr: pr.verifiedCount > 0,
    });
  }

  return results;
}

/** Resolve a log row to a standard when aggregating from raw slices (tests). */
export function standardForExerciseName(name: string): StrengthStandardDef | undefined {
  return STRENGTH_STANDARDS.find((s) => s.match(name));
}

/** User-facing PR label for strength standards (e.g. `10 reps`, `30s`). */
export function formatStrengthPrLabel(kind: "reps" | "hold", metric: number): string {
  if (kind === "hold") return `${metric}s`;
  return `${metric} reps`;
}
import type { FormMovementId } from "@/lib/pose";
import type { RepCounterConfig } from "@/lib/rep-counter";
import { configForExercise } from "@/lib/rep-counter";
import type { LanguageCode } from "@/lib/types";

export type BossFightStatus = "ready" | "fighting" | "victory";
export type BossRepVerdict = "clean" | "no_rep";

export interface BossFightState {
  bossName: string;
  exerciseId: string;
  exerciseName: string;
  formMovementId: FormMovementId | null;
  maxHp: number;
  currentHp: number;
  cleanReps: number;
  noReps: number;
  status: BossFightStatus;
  lastVerdict: BossRepVerdict | null;
  lastCue: string;
}

export const BOSS_FORM_SCORE_MIN = 72;
export const BOSS_VICTORY_BONUS_XP = 75;

export interface BossDemoStep {
  atMs: number;
  verdict: BossRepVerdict;
  formScore: number;
}

export function bossHpFromTarget(targetReps: number): number {
  const base = targetReps > 0 ? targetReps : 5;
  return Math.min(8, Math.max(5, base));
}

export function createBossFight(input: {
  bossName: string;
  exerciseId: string;
  exerciseName: string;
  formMovementId?: FormMovementId | null;
  maxHp?: number;
}): BossFightState {
  const maxHp = input.maxHp ?? 5;
  return {
    bossName: input.bossName,
    exerciseId: input.exerciseId,
    exerciseName: input.exerciseName,
    formMovementId: input.formMovementId ?? null,
    maxHp,
    currentHp: maxHp,
    cleanReps: 0,
    noReps: 0,
    status: "ready",
    lastVerdict: null,
    lastCue: "",
  };
}

export function beginBossFight(state: BossFightState): BossFightState {
  if (state.status !== "ready") return state;
  return { ...state, status: "fighting", lastVerdict: null, lastCue: "" };
}

export function refereeCue(
  languageCode: LanguageCode,
  kind: "no_depth" | "shallow" | "form",
): string {
  if (languageCode === "hi-IN") {
    if (kind === "no_depth") return "Poora neeche jao — no rep.";
    if (kind === "shallow") return "Adha rep nahi — full depth.";
    return "Form tight karo — no rep.";
  }
  if (kind === "no_depth") return "No rep. Full depth.";
  if (kind === "shallow") return "Half rep — no count.";
  return "Form broke down — no rep.";
}

export function judgeRepFromMetrics(input: {
  minAngle: number;
  formScore: number;
  config: RepCounterConfig;
}): BossRepVerdict {
  const depthOk = input.minAngle <= input.config.downAngle + 4;
  const formOk = input.formScore >= BOSS_FORM_SCORE_MIN;
  if (depthOk && formOk) return "clean";
  return "no_rep";
}

export function noRepCueForMetrics(
  languageCode: LanguageCode,
  input: { minAngle: number; formScore: number; config: RepCounterConfig },
): string {
  const depthOk = input.minAngle <= input.config.downAngle + 4;
  if (!depthOk) return refereeCue(languageCode, "no_depth");
  if (input.formScore < BOSS_FORM_SCORE_MIN) return refereeCue(languageCode, "form");
  return refereeCue(languageCode, "shallow");
}

export function applyBossRepVerdict(
  state: BossFightState,
  verdict: BossRepVerdict,
  cue: string,
): BossFightState {
  if (state.status !== "fighting") return state;

  if (verdict === "no_rep") {
    return {
      ...state,
      noReps: state.noReps + 1,
      lastVerdict: "no_rep",
      lastCue: cue,
    };
  }

  const currentHp = Math.max(0, state.currentHp - 1);
  const cleanReps = state.cleanReps + 1;
  const victory = currentHp === 0;
  return {
    ...state,
    currentHp,
    cleanReps,
    lastVerdict: "clean",
    lastCue: cue || "Clean hit.",
    status: victory ? "victory" : "fighting",
  };
}

/** Deterministic demo script: clean reps drop HP, one shallow rep triggers no_rep within ~12s. */
export function getBossDemoSequence(
  movement: FormMovementId,
  maxHp = 5,
): BossDemoStep[] {
  const steps: BossDemoStep[] = [];
  let t = 1800;
  const cleanNeeded = maxHp;
  let cleanScheduled = 0;
  let attempts = 0;
  const shallowAt = Math.min(2, cleanNeeded - 1);

  while (cleanScheduled < cleanNeeded && t < 14_000) {
    attempts += 1;
    const injectShallow = attempts === shallowAt + 1 && cleanScheduled < cleanNeeded;
    if (injectShallow) {
      steps.push({ atMs: t, verdict: "no_rep", formScore: 58 });
    } else {
      steps.push({ atMs: t, verdict: "clean", formScore: 88 + (cleanScheduled % 3) });
      cleanScheduled += 1;
    }
    t += movement === "plank" ? 2200 : 2000;
  }

  return steps;
}

export function victoryLine(languageCode: LanguageCode, bossName: string): string {
  if (languageCode === "hi-IN") {
    return `${bossName} boss clear — shabash, champion!`;
  }
  return `${bossName} cleared. Boss down — you earned it.`;
}

export function configForBoss(exerciseName: string): RepCounterConfig {
  return configForExercise(exerciseName);
}
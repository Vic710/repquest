import { CALISTHENICS_KB, getNode } from "@/data/calisthenics-kb";
import type { SkillNode } from "@/lib/types";
import type { FlatWorkoutSet, WorkoutSession } from "@/lib/workoutSession";
import { currentFlatSet } from "@/lib/workoutSession";

export function skillNodeForExercise(exerciseId: string, exerciseName: string): SkillNode | undefined {
  return getNode(exerciseId) ?? CALISTHENICS_KB.find(
    (node) =>
      node.name.toLowerCase() === exerciseName.toLowerCase() ||
      node.aliases?.some((alias) => alias.toLowerCase() === exerciseName.toLowerCase()),
  );
}

export function easierRegressionNode(node: SkillNode): SkillNode | undefined {
  if (!node.regression?.trim()) return undefined;
  return CALISTHENICS_KB.find((candidate) => candidate.nextNodeId === node.id);
}

export function swapCurrentExerciseForEasier(session: WorkoutSession): WorkoutSession {
  if (session.phase === "complete") return session;
  const current = currentFlatSet(session);
  if (!current) return session;

  const node = skillNodeForExercise(current.exerciseId, current.exerciseName);
  const easier = node ? easierRegressionNode(node) : undefined;
  if (!easier) return session;

  const nextFlat: FlatWorkoutSet[] = session.flat.map((row) => {
    if (row.exerciseId !== current.exerciseId) return row;
    return {
      ...row,
      exerciseId: easier.id,
      exerciseName: easier.name,
      targetReps: easier.targetReps ?? row.targetReps,
      targetHoldSeconds: easier.targetHoldSeconds ?? row.targetHoldSeconds,
    };
  });

  return {
    ...session,
    flat: nextFlat,
    entryValue: easier.targetHoldSeconds ?? easier.targetReps ?? session.entryValue,
  };
}

export function canEasierSwap(exerciseId: string, exerciseName: string): boolean {
  const node = skillNodeForExercise(exerciseId, exerciseName);
  return Boolean(node && easierRegressionNode(node));
}
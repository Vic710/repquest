import { retrieveCorpus, retrieveNodes } from "@/lib/rag";
import type { BodyweightExercise, LanguageCode, SkillNode } from "@/lib/types";

export interface DoubtCitation {
  id: string;
  name: string;
  category: string;
  reason: string;
}

export interface DoubtSolverResult {
  answer: string;
  citations: DoubtCitation[];
  suggestedDrill: string;
  spokenScript: string;
  model: string;
}

export interface DoubtSource {
  id: string;
  name: string;
  category: string;
  reason: string;
  cue: string;
  regression: string;
}

function nodeSource(node: SkillNode): DoubtSource {
  return {
    id: node.id,
    name: node.name,
    category: node.track,
    reason: `${node.name} matches this doubt through its unlock standard and form cues.`,
    cue: node.formCues[0] ?? node.unlockBenchmark,
    regression: node.regression,
  };
}

function exerciseSource(exercise: BodyweightExercise): DoubtSource {
  return {
    id: exercise.id,
    name: exercise.name,
    category: exercise.category,
    reason: `${exercise.name} is a grounded bodyweight match for this question.`,
    cue: exercise.instructions[0] ?? exercise.name,
    regression: exercise.instructions[1] ?? exercise.name,
  };
}

export function retrieveDoubtSources(question: string, limit = 5): DoubtSource[] {
  const nodes = retrieveNodes(question, limit).map(nodeSource);
  const exercises = retrieveCorpus(question, limit).map(exerciseSource);
  const merged: DoubtSource[] = [];
  for (const source of [...nodes, ...exercises]) {
    if (merged.some((item) => item.id === source.id)) continue;
    merged.push(source);
    if (merged.length >= limit) break;
  }
  return merged;
}

export function doubtContext(sources: DoubtSource[]): string {
  return sources
    .map(
      (source) =>
        `${source.id} | ${source.name} | ${source.category}\nCue: ${source.cue}\nRegression: ${source.regression}`,
    )
    .join("\n\n");
}

export function fallbackDoubtAnswer(
  question: string,
  sources: DoubtSource[],
  language: LanguageCode,
): DoubtSolverResult {
  const primary = sources[0];
  const answer = primary
    ? `${primary.name}: ${primary.cue} If that breaks down, regress to ${primary.regression} Stop if you feel sharp joint pain.`
    : "Keep the joints stacked, shorten the range, and stop if a joint feels sharp pain.";
  const spokenScript = primary
    ? `${primary.name}. ${primary.cue}`
    : "Shorten the range and keep the joints stacked.";
  return {
    answer:
      language === "en-IN"
        ? answer
        : `${answer} (${language} voice reply needs SARVAM_API_KEY; showing the grounded English cue.)`,
    citations: sources.map(({ id, name, category, reason }) => ({
      id,
      name,
      category,
      reason,
    })),
    suggestedDrill: primary?.regression ?? "Dead hang or incline regression, 3 easy sets.",
    spokenScript,
    model: "rag-fallback",
  };
}

export function normalizeDoubtSolverResult(
  raw: Record<string, unknown> | null,
  fallback: DoubtSolverResult,
  model: string,
): DoubtSolverResult {
  const citations = Array.isArray(raw?.citations)
    ? raw.citations
        .map((item) => {
          if (!item || typeof item !== "object") return null;
          const row = item as Record<string, unknown>;
          const id = String(row.id ?? "").trim();
          const name = String(row.name ?? "").trim();
          if (!id || !name) return null;
          return {
            id,
            name,
            category: String(row.category ?? "skill"),
            reason: String(row.reason ?? "Grounded RAG match."),
          };
        })
        .filter((item): item is DoubtCitation => Boolean(item))
    : fallback.citations;

  return {
    answer: String(raw?.answer ?? fallback.answer).trim() || fallback.answer,
    citations: citations.length ? citations.slice(0, 5) : fallback.citations,
    suggestedDrill:
      String(raw?.suggestedDrill ?? fallback.suggestedDrill).trim() || fallback.suggestedDrill,
    spokenScript:
      String(raw?.spokenScript ?? raw?.answer ?? fallback.spokenScript).trim() ||
      fallback.spokenScript,
    model,
  };
}

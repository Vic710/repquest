import { getNode } from "@/data/calisthenics-kb";
import { requireSignedInCaller } from "@/lib/caller";
import { isLanguageCode, languageInstruction } from "@/lib/languages";
import {
  extractJsonObject,
  normalizeDoubtResult,
  normalizeSetResult,
} from "@/lib/parse";
import { detectCoachMode, retrieveGrounding } from "@/lib/rag";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { chatComplete, jsonError } from "@/lib/sarvam";
import type { CoachRequest, LanguageCode } from "@/lib/types";

function setSystemPrompt(language: LanguageCode, context: string): string {
  return [
    "You are RepQuest, a strict but encouraging calisthenics coach.",
    "Ground every claim in the knowledge base context. Do not invent unlock standards.",
    "Parse the athlete's set log, including Hinglish and Indic phrasing.",
    "Return ONLY a JSON object with keys:",
    "exercise, reps, sets, holdSeconds, xpEarned, questDelta, formNote, coachCue, unlockedNext, matchedNodeId.",
    "reps and sets are numbers. holdSeconds is a number or null.",
    "xpEarned is an integer. questDelta is how many sets this log contributes today.",
    "unlockedNext is true only if the log clearly meets the current node's unlock benchmark.",
    "matchedNodeId must be one of the node ids in the context.",
    "coachCue is a punchy 1-2 sentence spoken cue.",
    languageInstruction(language),
    "Knowledge base context:",
    context,
  ].join("\n");
}

function doubtSystemPrompt(language: LanguageCode, context: string): string {
  return [
    "You are RepQuest, a calisthenics coach answering form and progression doubts.",
    "Use only the grounded knowledge base context. If the context is thin, say so and give the safest regression.",
    "Return ONLY a JSON object with keys: answer, coachCue, matchedNodeId.",
    "answer is 2-5 sentences. coachCue is a short spoken version of the same advice.",
    "matchedNodeId must be one of the node ids in the context.",
    languageInstruction(language),
    "Knowledge base context:",
    context,
  ].join("\n");
}

export async function POST(request: Request) {
  const started = Date.now();
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return unauthorized;

  const limited = enforceRateLimit("coach");
  if (limited) return limited;

  try {
    const raw = await readLimitedBytes(request, 8_192);
    if (raw instanceof Response) return raw;
    const body = JSON.parse(new TextDecoder().decode(raw)) as Partial<CoachRequest>;
    const text = body.text?.trim() ?? "";
    if (!text) {
      return Response.json({ error: "text is required" }, { status: 400 });
    }
    if (text.length > 500) {
      return Response.json(
        { error: "Keep the set log or question under 500 characters." },
        { status: 400 },
      );
    }

    const language: LanguageCode = isLanguageCode(body.language_code ?? "")
      ? (body.language_code as LanguageCode)
      : "en-IN";
    const mode = detectCoachMode(text, body.mode ?? "auto");
    const { nodes, context } = retrieveGrounding(text, body.nodeId);
    const primary = (body.nodeId && getNode(body.nodeId)) || nodes[0];
    const ragNodeIds = nodes.map((node) => node.id);

    if (mode === "doubt") {
      const modelUsed = "sarvam-105b";
      const content = await chatComplete({
        model: modelUsed,
        temperature: 0.2,
        maxTokens: 1100,
        messages: [
          { role: "system", content: doubtSystemPrompt(language, context) },
          { role: "user", content: text },
        ],
      });
      const parsed = extractJsonObject(content);
      return Response.json(
        normalizeDoubtResult(
          parsed,
          primary,
          Date.now() - started,
          modelUsed,
          ragNodeIds,
          content,
        ),
      );
    }

    const modelUsed = "sarvam-105b-conversations";
    const content = await chatComplete({
      model: modelUsed,
      temperature: 0.2,
      maxTokens: 800,
      messages: [
        { role: "system", content: setSystemPrompt(language, context) },
        { role: "user", content: text },
      ],
    });
    const parsed = extractJsonObject(content);
    return Response.json(
      normalizeSetResult(
        parsed,
        text,
        primary,
        Date.now() - started,
        modelUsed,
        ragNodeIds,
      ),
    );
  } catch (error) {
    return jsonError(error);
  }
}

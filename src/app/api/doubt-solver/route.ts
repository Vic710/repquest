import { adaptiveCoachingPrompt } from "@/lib/adaptive";
import { requireAthleteId, requireSignedInCaller, verifiedRateLimitCallerId } from "@/lib/caller";
import { isAdaptiveProfileMode } from "@/lib/userProfile";
import { ensureUserProfile } from "@/lib/userProfileDb";
import {
  doubtContext,
  fallbackDoubtAnswer,
  normalizeDoubtSolverResult,
  retrieveDoubtSources,
} from "@/lib/doubtSolver";
import { isLanguageCode, languageInstruction } from "@/lib/languages";
import { extractJsonObject } from "@/lib/parse";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { chatComplete, isSarvamConfigured, jsonError } from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";

export async function POST(request: Request) {
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return unauthorized;

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) return rateId;

  const limited = enforceRateLimit("doubt-solver", rateId);
  if (limited) return limited;

  try {
    const raw = await readLimitedBytes(request, 8_192);
    if (raw instanceof Response) return raw;
    const body = JSON.parse(new TextDecoder().decode(raw)) as {
      question?: string;
      language?: string;
      language_code?: string;
      callerContext?: string;
    };
    const question = body.question?.trim() ?? "";
    if (!question) {
      return Response.json({ error: "question is required" }, { status: 400 });
    }
    if (question.length > 500) {
      return Response.json(
        { error: "Keep the question under 500 characters." },
        { status: 400 },
      );
    }

    const athleteId = await requireAthleteId(request);
    if (athleteId instanceof Response) return athleteId;
    const profile = ensureUserProfile(athleteId);
    const adaptiveMode =
      isAdaptiveProfileMode(profile.adaptiveMode) ? profile.adaptiveMode : "none";
    const adaptiveBlock =
      adaptiveMode === "none" ? "" : `\n${adaptiveCoachingPrompt(adaptiveMode)}`;

    const language: LanguageCode = isLanguageCode(body.language ?? body.language_code ?? "")
      ? ((body.language ?? body.language_code) as LanguageCode)
      : (profile.language ?? "en-IN");
    const sources = retrieveDoubtSources(
      `${question} ${body.callerContext ?? ""}`.trim(),
      5,
    );
    const fallback = fallbackDoubtAnswer(question, sources, language);

    if (!isSarvamConfigured()) {
      return Response.json(fallback);
    }

    const content = await chatComplete({
      model: "sarvam-105b-conversations",
      temperature: 0.2,
      maxTokens: 900,
      messages: [
        {
          role: "system",
          content: [
            "You are RepQuest, a calisthenics coach answering form and progression doubts.",
            "Use only the grounded knowledge base context. Give practical form fixes, regressions, and safety cues.",
            "Return ONLY JSON with keys: answer, citations, suggestedDrill, spokenScript.",
            "citations is an array of { id, name, category, reason } using ids from the context.",
            "answer is 2-5 sentences. spokenScript is a short spoken version.",
            languageInstruction(language),
            adaptiveBlock,
            "Knowledge base context:",
            doubtContext(sources),
          ].join("\n"),
        },
        { role: "user", content: question },
      ],
    });

    return Response.json(
      normalizeDoubtSolverResult(
        extractJsonObject(content),
        fallback,
        "sarvam-105b-conversations",
      ),
    );
  } catch (error) {
    return jsonError(error);
  }
}

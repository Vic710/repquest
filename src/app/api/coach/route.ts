import { getSkill } from "@/data/skill-tree";
import {
  attachGuestSessionIfNeeded,
  requireAthleteId,
  requireSignedInCaller,
  verifiedRateLimitCallerId,
} from "@/lib/caller";
import { gymTalkInstruction, resolveMirrorLanguage } from "@/lib/autoLanguageMirror";
import { isLanguageCode } from "@/lib/languages";
import {
  extractJsonObject,
  formatWeeklyBriefAnswer,
  normalizeDoubtResult,
  normalizeSetResult,
  normalizeWeeklyBrief,
} from "@/lib/parse";
import { detectCoachMode, retrieveGrounding } from "@/lib/rag";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { appendPersonaToSystemPrompt } from "@/lib/coachPersona";
import { chatComplete, jsonError } from "@/lib/sarvam";
import {
  isCoachPersona,
  type CoachPersona,
  type ResolutionGoal,
} from "@/lib/userProfile";
import { adaptiveCoachingPrompt } from "@/lib/adaptive";
import { isAdaptiveProfileMode } from "@/lib/userProfile";
import { ensureUserProfile } from "@/lib/userProfileDb";
import type { CoachRequest, LanguageCode } from "@/lib/types";

function appendAdaptiveSafety(prompt: string, adaptiveMode: string): string {
  if (!isAdaptiveProfileMode(adaptiveMode) || adaptiveMode === "none") return prompt;
  const extra = adaptiveCoachingPrompt(adaptiveMode);
  return extra ? `${prompt}\n${extra}` : prompt;
}

function setSystemPrompt(
  language: LanguageCode,
  context: string,
  persona: CoachPersona,
  resolutionGoal: ResolutionGoal,
  adaptiveMode: string,
): string {
  const base = [
    "You are RepQuest, a strict but encouraging calisthenics coach.",
    "Ground every claim in the knowledge base context. Do not invent unlock standards.",
    "Parse the athlete's set log, including Hinglish and Indic phrasing.",
    "Return ONLY a JSON object with keys:",
    "exercise, reps, sets, holdSeconds, xpEarned, questDelta, formNote, coachCue, unlockedNext, matchedNodeId.",
    "reps and sets are numbers. holdSeconds is a number or null.",
    "xpEarned is an integer. questDelta is how many sets this log contributes today.",
    "unlockedNext is true only if the log clearly meets the current node's unlock benchmark.",
    "matchedNodeId must be one of the node ids in the context.",
    "    coachCue is a punchy 1-2 sentence spoken cue.",
    gymTalkInstruction(language),
    "Knowledge base context:",
    context,
  ].join("\n");
  return appendAdaptiveSafety(
    appendPersonaToSystemPrompt(base, persona, resolutionGoal),
    adaptiveMode,
  );
}

function weeklyBriefSystemPrompt(language: LanguageCode): string {
  return [
    "You are RepQuest, a calisthenics coach writing a 7-day training debrief.",
    "Use ONLY the exact numbers in the athlete message. Never invent sessions, days, reps, sets, or zeros.",
    "Return a JSON object with three string keys: win, balance, nextFocus — each 1 to 2 complete sentences grounded only in the provided numbers.",
    "Write real prose in every field. Never use placeholders, ellipses, or stub text.",
    "No emojis, no hype filler, no exclamation marks.",
    gymTalkInstruction(language),
  ].join("\n");
}

async function generateWeeklyBrief(
  text: string,
  language: LanguageCode,
  temperature: number,
): Promise<ReturnType<typeof normalizeWeeklyBrief>> {
  const content = await chatComplete({
    model: "sarvam-105b",
    temperature,
    maxTokens: 600,
    messages: [
      { role: "system", content: weeklyBriefSystemPrompt(language) },
      { role: "user", content: text },
    ],
  });
  return normalizeWeeklyBrief(extractJsonObject(content), content);
}

function doubtSystemPrompt(
  language: LanguageCode,
  context: string,
  persona: CoachPersona,
  resolutionGoal: ResolutionGoal,
  adaptiveMode: string,
): string {
  const base = [
    "You are RepQuest, a calisthenics coach answering form and progression doubts.",
    "Use only the grounded knowledge base context. If the context is thin, say so and give the safest regression.",
    "Return ONLY a JSON object with keys: answer, coachCue, matchedNodeId.",
    "answer is 2-5 sentences. coachCue is a short spoken version of the same advice.",
    "    matchedNodeId must be one of the node ids in the context.",
    gymTalkInstruction(language),
    "Knowledge base context:",
    context,
  ].join("\n");
  return appendAdaptiveSafety(
    appendPersonaToSystemPrompt(base, persona, resolutionGoal),
    adaptiveMode,
  );
}

export async function POST(request: Request) {
  const started = Date.now();
  const done = (response: Response) =>
    attachGuestSessionIfNeeded(request, response);
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return done(unauthorized);

  try {
    const raw = await readLimitedBytes(request, 8_192);
    if (raw instanceof Response) return raw;
    const body = JSON.parse(new TextDecoder().decode(raw)) as Partial<CoachRequest>;
    const text = body.text?.trim() ?? "";
    if (!text) {
      return done(Response.json({ error: "text is required" }, { status: 400 }));
    }
    if (text.length > 500) {
      return done(
        Response.json(
          { error: "Keep the set log or question under 500 characters." },
          { status: 400 },
        ),
      );
    }

    const athleteId = await requireAthleteId(request);
    if (athleteId instanceof Response) return done(athleteId);
    const rateId = await verifiedRateLimitCallerId(request);
    if (rateId instanceof Response) return done(rateId);
    const limited = enforceRateLimit("coach", rateId, "standard");
    if (limited) return done(limited);
    const storedProfile = ensureUserProfile(athleteId);
    const bodyPersona = (body as { coachPersona?: unknown }).coachPersona;
    const persona = isCoachPersona(bodyPersona)
      ? bodyPersona
      : (storedProfile?.coachPersona ?? "encouraging");
    const resolutionGoal = storedProfile?.goal ?? "first-10-pullups";
    const adaptiveMode = storedProfile?.adaptiveMode ?? "none";

    const profileLanguage: LanguageCode = isLanguageCode(body.language_code ?? "")
      ? (body.language_code as LanguageCode)
      : (storedProfile?.language ?? "en-IN");

    if (body.mode === "weekly_brief") {
      const modelUsed = "sarvam-105b";
      let weeklyBrief = await generateWeeklyBrief(text, profileLanguage, 0.15);
      if (!weeklyBrief) {
        weeklyBrief = await generateWeeklyBrief(text, profileLanguage, 0.2);
      }
      if (!weeklyBrief) {
        return done(
          Response.json({
            kind: "weekly_brief" as const,
            source: "fallback" as const,
            weeklyBrief: null,
            answer: "",
            latencyMs: Date.now() - started,
            modelUsed,
          }),
        );
      }
      return done(
        Response.json({
          kind: "weekly_brief" as const,
          source: "sarvam" as const,
          weeklyBrief,
          answer: formatWeeklyBriefAnswer(weeklyBrief),
          latencyMs: Date.now() - started,
          modelUsed,
        }),
      );
    }

    const mirror = await resolveMirrorLanguage(text, profileLanguage);
    const language = mirror.replyLanguage;

    const mode = detectCoachMode(text, body.mode ?? "auto");
    const { nodes, context, sourceIds } = retrieveGrounding(text, body.nodeId);
    const primary = (body.nodeId && getSkill(body.nodeId)) || nodes[0];
    const ragNodeIds = sourceIds;

    if (mode === "doubt") {
      const modelUsed = "sarvam-105b";
      const content = await chatComplete({
        model: modelUsed,
        temperature: 0.2,
        maxTokens: 1100,
        messages: [
          {
            role: "system",
            content: doubtSystemPrompt(language, context, persona, resolutionGoal, adaptiveMode),
          },
          { role: "user", content: text },
        ],
      });
      const parsed = extractJsonObject(content);
      return done(
        Response.json({
          ...normalizeDoubtResult(
            parsed,
            primary,
            Date.now() - started,
            modelUsed,
            ragNodeIds,
            content,
          ),
          detectedLanguage: mirror.detectedLanguage,
          languageAutoSwitched: mirror.autoSwitched,
        }),
      );
    }

    const modelUsed = "sarvam-105b-conversations";
    const content = await chatComplete({
      model: modelUsed,
      temperature: 0.2,
      maxTokens: 800,
      messages: [
        {
          role: "system",
          content: setSystemPrompt(language, context, persona, resolutionGoal, adaptiveMode),
        },
        { role: "user", content: text },
      ],
    });
    const parsed = extractJsonObject(content);
    return done(
      Response.json({
        ...normalizeSetResult(
          parsed,
          text,
          primary,
          Date.now() - started,
          modelUsed,
          ragNodeIds,
        ),
        detectedLanguage: mirror.detectedLanguage,
        languageAutoSwitched: mirror.autoSwitched,
      }),
    );
  } catch (error) {
    return done(jsonError(error));
  }
}

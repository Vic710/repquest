import { requireAthleteId, verifiedRateLimitCallerId } from "@/lib/caller";
import {
  ensureProfile,
  listAllSetLogs,
  listFormChecks,
} from "@/lib/db";
import { ensureUserProfile } from "@/lib/userProfileDb";
import { isLanguageCode } from "@/lib/languages";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { chatComplete, isSarvamConfigured, jsonError } from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";
import {
  buildFallbackWeeklyReview,
  buildWeeklyQuestStats,
  buildWeeklyReviewPrompt,
  computeWeeklyBossQuests,
  extractReviewText,
  type WeeklyReviewStats,
} from "@/lib/weeklyQuests";

export const dynamic = "force-dynamic";

const MODEL = "sarvam-105b-conversations" as const;

function resolveLanguage(
  requested: string | undefined,
  fallback: LanguageCode,
): LanguageCode {
  return requested && isLanguageCode(requested) ? requested : fallback;
}

function loadWeeklyReviewStats(userId: string): WeeklyReviewStats {
  const profile = ensureProfile(userId);
  return buildWeeklyQuestStats({
    logs: listAllSetLogs(userId),
    formChecks: listFormChecks(userId, 80),
    currentStreak: profile.currentStreak,
    completedPlanDaysCount: profile.completedPlanDays.length,
    goal: profile.goal,
    displayName: profile.displayName,
    rank: profile.rank,
    xp: profile.xp,
    streakFreezes: profile.streakFreezes,
  });
}

function statsSummary(stats: WeeklyReviewStats) {
  return {
    setsThisWeek: stats.setsThisWeek,
    repsThisWeek: stats.repsThisWeek,
    formChecksThisWeek: stats.formChecksThisWeek,
    bestFormScore: stats.bestFormScore,
    currentStreak: stats.currentStreak,
    completedPlanDaysCount: stats.completedPlanDaysCount,
    prsThisWeek: stats.prsThisWeek,
    topPrLabel: stats.topPrLabel,
    questsCleared: stats.questsCleared,
    rank: stats.rank,
    streakFreezes: stats.streakFreezes,
    displayName: stats.displayName,
    goal: stats.goal,
    xp: stats.xp,
  };
}

export async function GET(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const stats = loadWeeklyReviewStats(userId);
  const quests = computeWeeklyBossQuests(stats);
  const profile = ensureProfile(userId);
  return Response.json(
    {
      statsSummary: statsSummary(stats),
      quests,
      languageCode: profile.preferredLanguage,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) {
    return rateId;
  }

  const limited = enforceRateLimit("weekly-review", rateId, "standard");
  if (limited) return limited;

  try {
    const raw = await readLimitedBytes(request, 8_192);
    if (raw instanceof Response) return raw;

    const text = new TextDecoder().decode(raw).trim();
    let body: { languageCode?: string; language_code?: string } = {};
    if (text) {
      try {
        body = JSON.parse(text) as { languageCode?: string; language_code?: string };
      } catch {
        return Response.json({ error: "JSON body is required" }, { status: 400 });
      }
    }

    const profile = ensureProfile(userId);
    const userProfile = ensureUserProfile(userId);
    const languageCode = resolveLanguage(
      body.languageCode ?? body.language_code,
      userProfile.language ?? profile.preferredLanguage,
    );
    const stats = loadWeeklyReviewStats(userId);
    const fallback = buildFallbackWeeklyReview(stats, languageCode);

    if (!isSarvamConfigured()) {
      return Response.json({
        reviewText: fallback,
        languageCode,
        model: "fallback",
        statsSummary: statsSummary(stats),
      });
    }

    const content = await chatComplete({
      model: MODEL,
      temperature: 0.4,
      maxTokens: 400,
      messages: [
        {
          role: "system",
          content: buildWeeklyReviewPrompt(
            stats,
            languageCode,
            userProfile.coachPersona,
            userProfile.goal,
          ),
        },
        {
          role: "user",
          content: "Write this athlete's weekly coaching review now.",
        },
      ],
    });

    return Response.json({
      reviewText: extractReviewText(content) ?? fallback,
      languageCode,
      model: MODEL,
      statsSummary: statsSummary(stats),
    });
  } catch (error) {
    return jsonError(error);
  }
}

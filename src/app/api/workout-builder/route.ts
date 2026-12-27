import { adaptiveCoachingPrompt } from "@/lib/adaptive";
import { requireAthleteId, requireSignedInCaller, verifiedRateLimitCallerId } from "@/lib/caller";
import { isAdaptiveProfileMode } from "@/lib/userProfile";
import { ensureUserProfile } from "@/lib/userProfileDb";
import { isLanguageCode, languageInstruction } from "@/lib/languages";
import { extractJsonObject } from "@/lib/parse";
import { enforceRateLimit, readLimitedBytes } from "@/lib/rate-limit";
import { chatComplete, isSarvamConfigured, jsonError } from "@/lib/sarvam";
import type { LanguageCode } from "@/lib/types";
import {
  fallbackWorkout,
  normalizeWorkoutPlan,
  workoutBuilderLevelRules,
  WORKOUT_DURATIONS,
  WORKOUT_EQUIPMENT,
  WORKOUT_FOCUS,
  WORKOUT_LEVELS,
  type WorkoutDuration,
  type WorkoutEquipment,
  type WorkoutFocus,
  type WorkoutLevel,
} from "@/lib/workoutBuilder";

export async function POST(request: Request) {
  const unauthorized = await requireSignedInCaller(request);
  if (unauthorized) return unauthorized;

  const rateId = await verifiedRateLimitCallerId(request);
  if (rateId instanceof Response) return rateId;

  const limited = enforceRateLimit("workout-builder", rateId);
  if (limited) return limited;

  try {
    const raw = await readLimitedBytes(request, 8_192);
    if (raw instanceof Response) return raw;
    const body = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
    const equipment = body.equipment as WorkoutEquipment;
    const durationMin = Number(body.durationMin) as WorkoutDuration;
    const focus = body.focus as WorkoutFocus;
    const level = body.level as WorkoutLevel;
    if (
      !WORKOUT_EQUIPMENT.includes(equipment) ||
      !WORKOUT_DURATIONS.includes(durationMin) ||
      !WORKOUT_FOCUS.includes(focus) ||
      !WORKOUT_LEVELS.includes(level)
    ) {
      return Response.json(
        { error: "equipment, durationMin, focus, and level are required" },
        { status: 400 },
      );
    }

    const athleteId = await requireAthleteId(request);
    if (athleteId instanceof Response) return athleteId;
    const profile = ensureUserProfile(athleteId);
    const adaptiveMode =
      isAdaptiveProfileMode(profile.adaptiveMode) ? profile.adaptiveMode : "none";
    const adaptiveBlock =
      adaptiveMode === "none" ? "" : adaptiveCoachingPrompt(adaptiveMode);

    const language: LanguageCode = isLanguageCode(String(body.language ?? ""))
      ? (body.language as LanguageCode)
      : (profile.language ?? "en-IN");
    const fallback = fallbackWorkout({ equipment, durationMin, focus, level });

    const guard = { level, focus, equipment };

    if (!isSarvamConfigured()) {
      return Response.json(fallback);
    }

    const content = await chatComplete({
      model: "sarvam-105b-conversations",
      temperature: 0.3,
      maxTokens: 1000,
      messages: [
        {
          role: "system",
          content: [
            "You are RepQuest, building a short bodyweight workout.",
            "Use only the grounded fallback exercises unless a safer regression is required.",
            workoutBuilderLevelRules(level),
            adaptiveBlock,
            "Return ONLY JSON with keys: title, warmupNote, exercises, coachIntro.",
            "exercises is an array of { name, sets, repsOrSeconds, restSec, cue }.",
            languageInstruction(language),
            "Grounded fallback routine:",
            JSON.stringify(fallback),
          ].join("\n"),
        },
        {
          role: "user",
          content: `Build a ${durationMin} minute ${level} ${focus} workout with equipment ${equipment}.`,
        },
      ],
    });

    return Response.json(
      normalizeWorkoutPlan(extractJsonObject(content), fallback, "sarvam-105b-conversations", guard),
    );
  } catch (error) {
    return jsonError(error);
  }
}

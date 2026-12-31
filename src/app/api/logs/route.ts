import { getNode } from "@/data/calisthenics-kb";
import { readJsonObjectBody } from "@/lib/apiJsonBody";
import { guardAthleteWrite, jsonResponse } from "@/lib/apiWriteGuard";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { deleteSetLogForRequest } from "@/lib/deleteSetLogHandler";
import {
  capLogString,
  clampLogHoldSeconds,
  clampLogReps,
  clampLogSets,
  LOG_EXERCISE_NAME_MAX,
  LOG_TEXT_FIELD_MAX,
} from "@/lib/logInputValidation";
import { QUEST_BONUS_XP, celebrationTriggers } from "@/lib/habit";
import { rankForXp as rankFromXp } from "@/lib/retention";
import {
  ensureProfile,
  insertSetLog,
  insertUsageEvent,
  listExerciseLogs,
  listSetLogs,
  updateProfile,
  upsertSkillProgress,
} from "@/lib/db";
import { getIstDateKey } from "@/lib/dateKey";
import { listCheckIns } from "@/lib/checkInDb";
import {
  computeXpEarned,
  dayStamp,
  isPersonalRecord,
  nextStreak,
  rankForXp,
  SET_SOURCES,
  type SetSource,
} from "@/lib/retention";
import {
  parseFormScore,
  parseVerificationMethod,
  verifiedXpBonus,
  verifiedXpTotal,
} from "@/lib/videoVerify";

export async function POST(request: Request) {
  const userId = await guardAthleteWrite(request, "logs");
  if (userId instanceof Response) {
    return userId;
  }

  const body = await readJsonObjectBody(request, 8_192);
  if (body instanceof Response) {
    return body;
  }

  const exerciseName = capLogString(body.exerciseName ?? body.exercise, LOG_EXERCISE_NAME_MAX);
  if (!exerciseName) {
    return Response.json({ error: "exerciseName is required" }, { status: 400 });
  }

  const profile = ensureProfile(userId);
  const reps = clampLogReps(body.reps);
  const sets = clampLogSets(body.sets);
  const holdSeconds = clampLogHoldSeconds(body.holdSeconds);
  const matchedNodeId = String(body.exerciseId ?? body.matchedNodeId ?? exerciseName);
  const source = SET_SOURCES.includes(body.source as SetSource)
    ? (body.source as SetSource)
    : "manual";
  const baseXp = computeXpEarned({ reps, sets, holdSeconds, matchedNodeId });
  const wantsVerified = body.verified === true;
  let formScore: number | null = null;
  let verificationMethod = parseVerificationMethod(body.verificationMethod);

  if (wantsVerified) {
    const parsedScore = parseFormScore(body.formScore);
    if (parsedScore === "invalid" || parsedScore == null) {
      return Response.json(
        { error: "formScore must be an integer from 0 to 100 when verified is true" },
        { status: 400 },
      );
    }
    formScore = parsedScore;
    if (!verificationMethod) {
      verificationMethod = "video_pose";
    }
  }

  const bossClearBonus = source === "pose_boss" ? 75 : 0;
  const xpEarned = (wantsVerified ? verifiedXpTotal(baseXp) : baseXp) + bossClearBonus;
  const xpBonus = (wantsVerified ? verifiedXpBonus(baseXp) : 0) + bossClearBonus;
  const previous = listExerciseLogs(userId, exerciseName);
  const isNewPR = isPersonalRecord(previous, { reps, holdSeconds });
  const lastLog = listSetLogs(userId, 1)[0];
  const today = getIstDateKey();
  const lastCheckIn = listCheckIns(userId, 90)
    .map((entry) => entry.date)
    .sort()
    .at(-1) ?? null;
  const lastLogDate = lastLog ? dayStamp(lastLog.loggedAt) : null;
  const lastWorkoutDate =
    lastLogDate && lastCheckIn
      ? lastLogDate > lastCheckIn
        ? lastLogDate
        : lastCheckIn
      : lastLogDate ?? lastCheckIn;
  const streak = nextStreak({
    currentStreak: profile.currentStreak,
    longestStreak: profile.longestStreak,
    streakFreezes: profile.streakFreezes,
    lastWorkoutDate,
    today,
  });
  const todaySetsBefore = listSetLogs(userId, 200)
    .filter((entry) => dayStamp(entry.loggedAt) === today)
    .reduce((sum, entry) => sum + entry.sets, 0);
  const questCompleted = todaySetsBefore < profile.dailyTargetSets && todaySetsBefore + sets >= profile.dailyTargetSets;
  const previousRank = profile.rank;
  const previousSkills = new Set(
    buildAthleteSnapshot(userId).player.masteredNodeIds,
  );
  const xp = profile.xp + xpEarned + (questCompleted ? QUEST_BONUS_XP : 0);

  const log = insertSetLog({
    userId,
    exerciseId: matchedNodeId,
    exerciseName,
    reps,
    sets,
    holdSeconds,
    rpe: body.rpe == null ? null : Math.round(Number(body.rpe)),
    xpEarned,
    source,
    transcript: capLogString(body.transcript, LOG_TEXT_FIELD_MAX),
    coachCue: capLogString(body.coachCue, LOG_TEXT_FIELD_MAX),
    languageCode: String(body.languageCode ?? profile.preferredLanguage),
    isNewPr: isNewPR,
    verified: wantsVerified,
    formScore: wantsVerified ? formScore : null,
    verificationMethod: wantsVerified ? verificationMethod : null,
  });

  updateProfile(userId, {
    xp,
    rank: rankForXp(xp),
    currentStreak: streak.currentStreak,
    longestStreak: streak.longestStreak,
    streakFreezes: streak.streakFreezes,
  });

  const node = getNode(matchedNodeId);
  if (node) {
    upsertSkillProgress(userId, node.id, "unlocked", {
      reps,
      holdSeconds: holdSeconds ?? 0,
    });
    const hit =
      (node.targetHoldSeconds
        ? (holdSeconds ?? 0) >= node.targetHoldSeconds
        : reps >= (node.targetReps ?? Number.POSITIVE_INFINITY)) &&
      sets >= 1;
    if (hit || body.unlockedNext === true) {
      upsertSkillProgress(userId, node.id, "mastered", {
        reps,
        holdSeconds: holdSeconds ?? 0,
      });
      if (node.nextNodeId) {
        upsertSkillProgress(userId, node.nextNodeId, "unlocked");
      }
    }
  }

  insertUsageEvent(userId, "set_logged", {
    exerciseName,
    source,
    isNewPR,
  });

  const state = buildAthleteSnapshot(userId);
  const skillUnlocked = state.player.masteredNodeIds.some((id) => !previousSkills.has(id));
  return jsonResponse(
    request,
    {
      log,
      isNewPR,
      verified: wantsVerified,
      formScore: wantsVerified ? formScore : null,
      xpBonus,
      celebrations: celebrationTriggers({
        isNewPR,
        questCompleted,
        skillUnlocked,
        rankedUp: state.profile.rank !== previousRank && rankFromXp(profile.xp) !== state.profile.rank,
      }),
      state,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function DELETE(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400 });
  }
  return deleteSetLogForRequest(request, id);
}

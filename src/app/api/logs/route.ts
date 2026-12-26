import { getNode } from "@/data/calisthenics-kb";
import { buildAthleteSnapshot } from "@/lib/athlete-state";
import { requireAthleteId } from "@/lib/caller";
import { deleteSetLog } from "@/lib/db";
import { QUEST_BONUS_XP, celebrationTriggers } from "@/lib/habit";
import { recomputeAthleteFromLogs } from "@/lib/recompute";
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
import {
  computeXpEarned,
  dayStamp,
  isPersonalRecord,
  nextStreak,
  rankForXp,
  SET_SOURCES,
  type SetSource,
} from "@/lib/retention";

export async function POST(request: Request) {
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const body = (await request.json()) as Record<string, unknown>;
  const exerciseName = String(body.exerciseName ?? body.exercise ?? "").trim();
  if (!exerciseName) {
    return Response.json({ error: "exerciseName is required" }, { status: 400 });
  }

  const profile = ensureProfile(userId);
  const reps = Math.max(0, Math.round(Number(body.reps ?? 0)));
  const sets = Math.max(1, Math.round(Number(body.sets ?? 1)));
  const holdSeconds =
    body.holdSeconds == null || body.holdSeconds === ""
      ? null
      : Math.max(0, Math.round(Number(body.holdSeconds)));
  const matchedNodeId = String(body.exerciseId ?? body.matchedNodeId ?? exerciseName);
  const source = SET_SOURCES.includes(body.source as SetSource)
    ? (body.source as SetSource)
    : "manual";
  const xpEarned = computeXpEarned({ reps, sets, holdSeconds, matchedNodeId });
  const previous = listExerciseLogs(userId, exerciseName);
  const isNewPR = isPersonalRecord(previous, { reps, holdSeconds });
  const lastLog = listSetLogs(userId, 1)[0];
  const today = new Date().toISOString().slice(0, 10);
  const streak = nextStreak({
    currentStreak: profile.currentStreak,
    longestStreak: profile.longestStreak,
    streakFreezes: profile.streakFreezes,
    lastWorkoutDate: lastLog ? dayStamp(lastLog.loggedAt) : null,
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
    transcript: String(body.transcript ?? ""),
    coachCue: String(body.coachCue ?? ""),
    languageCode: String(body.languageCode ?? profile.preferredLanguage),
    isNewPr: isNewPR,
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
  return Response.json(
    {
      log,
      isNewPR,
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
  const userId = await requireAthleteId(request);
  if (userId instanceof Response) {
    return userId;
  }

  const id = new URL(request.url).searchParams.get("id")?.trim() ?? "";
  if (!id) {
    return Response.json({ error: "id is required" }, { status: 400 });
  }

  const deleted = deleteSetLog(userId, id);
  if (!deleted) {
    return Response.json({ error: "Set log not found" }, { status: 404 });
  }

  return Response.json(
    { deletedId: id, state: recomputeAthleteFromLogs(userId) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

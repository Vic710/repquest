import { getIstDateKey } from "@/lib/dateKey";

export const DAILY_CHALLENGE_XP = 25;
export const DAILY_CHALLENGE_SECONDS = 30;

export interface DailyChallenge {
  id: string;
  title: string;
  exerciseName: string;
  exerciseId: string;
  reps: number;
  holdSeconds: number | null;
  durationSeconds: number;
  transcript: string;
}

const ROTATION: Omit<DailyChallenge, "id" | "durationSeconds">[] = [
  {
    title: "30s challenge: 10 strict push-ups",
    exerciseName: "Push-Ups",
    exerciseId: "push-standard",
    reps: 10,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 10 strict push-ups",
  },
  {
    title: "30s challenge: 30s hollow hold",
    exerciseName: "Hollow Body Hold",
    exerciseId: "core-hollow",
    reps: 0,
    holdSeconds: 30,
    transcript: "Daily micro-challenge: 30s hollow hold",
  },
  {
    title: "30s challenge: 12 air squats",
    exerciseName: "Squats",
    exerciseId: "legs-squat",
    reps: 12,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 12 air squats",
  },
  {
    title: "30s challenge: 20s dead hang",
    exerciseName: "Dead Hang",
    exerciseId: "pull-dead-hang",
    reps: 0,
    holdSeconds: 20,
    transcript: "Daily micro-challenge: 20s dead hang",
  },
  {
    title: "30s challenge: 8 diamond push-ups",
    exerciseName: "Diamond Push-Ups",
    exerciseId: "push-diamond",
    reps: 8,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 8 diamond push-ups",
  },
  {
    title: "30s challenge: 20s tuck L-sit",
    exerciseName: "L-Sit Tuck",
    exerciseId: "core-lsit",
    reps: 0,
    holdSeconds: 20,
    transcript: "Daily micro-challenge: 20s tuck L-sit",
  },
  {
    title: "30s challenge: 30s plank",
    exerciseName: "Plank Hold",
    exerciseId: "core-plank",
    reps: 0,
    holdSeconds: 30,
    transcript: "Daily micro-challenge: 30s plank",
  },
];

/** Deterministic challenge from YYYY-MM-DD date key (IST calendar day). */
export function dailyChallengeForDate(dateKey: string): DailyChallenge {
  const hash = [...dateKey].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const pick = ROTATION[hash % ROTATION.length]!;
  return { ...pick, durationSeconds: DAILY_CHALLENGE_SECONDS, id: `${dateKey}-${pick.exerciseId}` };
}

export function todayDateKey(now = new Date()): string {
  return getIstDateKey(now);
}

export function isDailyChallengeComplete(
  dailyChallengeCompletedDate: string | null,
  dateKey = todayDateKey(),
): boolean {
  return dailyChallengeCompletedDate === dateKey;
}

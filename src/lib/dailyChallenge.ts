export const DAILY_CHALLENGE_XP = 25;

export interface DailyChallenge {
  id: string;
  title: string;
  exerciseName: string;
  exerciseId: string;
  reps: number;
  holdSeconds: number | null;
  transcript: string;
}

const ROTATION: Omit<DailyChallenge, "id">[] = [
  {
    title: "Today's 2-Min Challenge: 15 Strict Push-Ups",
    exerciseName: "Push-Ups",
    exerciseId: "push-standard",
    reps: 15,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 15 strict push-ups",
  },
  {
    title: "Today's 2-Min Challenge: 45s Hollow Body Plank",
    exerciseName: "Plank Hold",
    exerciseId: "core-plank",
    reps: 0,
    holdSeconds: 45,
    transcript: "Daily micro-challenge: 45s hollow body plank",
  },
  {
    title: "Today's 2-Min Challenge: 20 Explosive Squats",
    exerciseName: "Squats",
    exerciseId: "legs-squat",
    reps: 20,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 20 explosive squats",
  },
  {
    title: "Today's 2-Min Challenge: 30s Active Dead Hang",
    exerciseName: "Dead Hang",
    exerciseId: "pull-ups",
    reps: 0,
    holdSeconds: 30,
    transcript: "Daily micro-challenge: 30s active dead hang",
  },
  {
    title: "Today's 2-Min Challenge: 12 Diamond Push-Ups",
    exerciseName: "Diamond Push-Ups",
    exerciseId: "push-standard",
    reps: 12,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 12 diamond push-ups",
  },
  {
    title: "Today's 2-Min Challenge: 40s L-Sit Tuck Hold",
    exerciseName: "L-Sit Tuck",
    exerciseId: "core-lsit",
    reps: 0,
    holdSeconds: 40,
    transcript: "Daily micro-challenge: 40s L-sit tuck hold",
  },
  {
    title: "Today's 2-Min Challenge: 25 Air Squats",
    exerciseName: "Squats",
    exerciseId: "legs-squat",
    reps: 25,
    holdSeconds: null,
    transcript: "Daily micro-challenge: 25 air squats",
  },
];

/** Deterministic challenge from YYYY-MM-DD date key (local or UTC). */
export function dailyChallengeForDate(dateKey: string): DailyChallenge {
  const hash = [...dateKey].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const pick = ROTATION[hash % ROTATION.length]!;
  return { ...pick, id: `${dateKey}-${pick.exerciseId}` };
}

export function todayDateKey(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isDailyChallengeComplete(
  dailyChallengeCompletedDate: string | null,
  dateKey = todayDateKey(),
): boolean {
  return dailyChallengeCompletedDate === dateKey;
}
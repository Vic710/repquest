export const CRICKET_PR_COMMENTARY_KEY = "repquest.cricketPrCommentary";

export function readCricketPrCommentaryEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(CRICKET_PR_COMMENTARY_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeCricketPrCommentaryEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CRICKET_PR_COMMENTARY_KEY, enabled ? "1" : "0");
  } catch {
    /* ignore */
  }
}

export function formatCricketPrLine(input: {
  exerciseName: string;
  reps?: number;
  holdSeconds?: number | null;
  language: string;
}): string {
  const feat =
    input.holdSeconds && input.holdSeconds > 0
      ? `${input.holdSeconds} second hold`
      : `${input.reps ?? 0} reps`;
  if (input.language.startsWith("hi") || input.language === "en-IN") {
    return `Kya baat hai! ${input.exerciseName} pe naya record — ${feat}! Stadium erupt ho gaya!`;
  }
  return `What a shot! New personal best on ${input.exerciseName} — ${feat}! The crowd goes wild!`;
}

export function formatCricketBossLine(language: string): string {
  if (language.startsWith("hi") || language === "en-IN") {
    return "Boss clear! Match-winning innings — ab agla skill unlock ki taraf.";
  }
  return "Boss cleared! Match-winning effort — on to the next skill tier.";
}
import {
  formatCricketBossLine,
  formatCricketPrLine,
  readCricketPrCommentaryEnabled,
} from "@/lib/cricketPrCommentary";
import { speakWithPreferredVoice } from "@/lib/ttsClient";
import type { LanguageCode } from "@/lib/types";

export async function playCricketPrCommentary(input: {
  exerciseName: string;
  reps: number;
  holdSeconds: number | null;
  languageCode: LanguageCode;
}): Promise<void> {
  if (!readCricketPrCommentaryEnabled()) return;
  const line = formatCricketPrLine({
    exerciseName: input.exerciseName,
    reps: input.reps,
    holdSeconds: input.holdSeconds,
    language: input.languageCode,
  });
  await speakWithPreferredVoice(line, input.languageCode);
}

export async function playCricketBossCommentary(languageCode: LanguageCode): Promise<void> {
  if (!readCricketPrCommentaryEnabled()) return;
  const line = formatCricketBossLine(languageCode);
  await speakWithPreferredVoice(line, languageCode);
}
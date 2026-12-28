export const LANGUAGE_CODES = [
  "en-IN",
  "hi-IN",
  "mr-IN",
  "ta-IN",
  "te-IN",
  "bn-IN",
] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export type SkillTrack = "pull" | "push" | "legs" | "core" | "skills";

export type NodeStatus = "mastered" | "current" | "locked";

export interface SkillNode {
  id: string;
  track: SkillTrack;
  name: string;
  shortName: string;
  order: number;
  unlockBenchmark: string;
  targetSets: number;
  targetReps?: number;
  targetHoldSeconds?: number;
  xpPerSet: number;
  aliases: string[];
  formCues: string[];
  commonMistakes: string[];
  regression: string;
  mobilityPrep?: string;
  prerequisites?: string[];
  nextNodeId: string | null;
}

export interface BodyweightExercise {
  id: string;
  name: string;
  level: string;
  category: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
}

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
}

export interface SttResponse {
  transcript: string;
  language_code: string | null;
  latencyMs: number;
}

export interface CoachWeeklyBriefBody {
  win: string;
  balance: string;
  nextFocus: string;
}

export interface CoachRequest {
  text: string;
  language_code: LanguageCode;
  mode?: "set" | "doubt" | "auto" | "weekly_brief";
  nodeId?: string;
}

export interface CoachSetResult {
  kind: "set";
  exercise: string;
  reps: number;
  sets: number;
  holdSeconds: number | null;
  xpEarned: number;
  questDelta: number;
  formNote: string;
  coachCue: string;
  unlockedNext: boolean;
  matchedNodeId: string;
  latencyMs: number;
  modelUsed: string;
  ragNodeIds: string[];
  detectedLanguage?: LanguageCode;
  languageAutoSwitched?: boolean;
}

export interface CoachDoubtResult {
  kind: "doubt";
  answer: string;
  coachCue: string;
  matchedNodeId: string;
  latencyMs: number;
  modelUsed: string;
  ragNodeIds: string[];
  detectedLanguage?: LanguageCode;
  languageAutoSwitched?: boolean;
}

export interface CoachWeeklyBriefResult {
  kind: "weekly_brief";
  source?: "sarvam" | "fallback";
  weeklyBrief: CoachWeeklyBriefBody | null;
  answer: string;
  latencyMs: number;
  modelUsed: string;
}

export type CoachResponse = CoachSetResult | CoachDoubtResult;

export interface TtsResponse {
  audioBase64: string;
  mimeType: "audio/wav" | "audio/mpeg";
  modelUsed: string;
  latencyMs: number;
  voiceMode?: "cloned" | "bulbul";
}

export interface TranslateResponse {
  translatedText: string;
  sourceLanguage: string;
  targetLanguage: LanguageCode;
  modelUsed: string;
  latencyMs: number;
}

export interface LoggedSet {
  id: string;
  at: string;
  exercise: string;
  reps: number;
  sets: number;
  holdSeconds: number | null;
  xpEarned: number;
  formNote: string;
  matchedNodeId: string;
  transcript: string;
}

export interface PlayerState {
  xp: number;
  streak: number;
  lastWorkoutDate: string | null;
  language: LanguageCode;
  loggedSets: LoggedSet[];
  masteredNodeIds: string[];
  currentNodeByTrack: Record<SkillTrack, string>;
  streakFreeze: boolean;
}

export interface HealthResponse {
  ok: true;
  sarvamConfigured: boolean;
}

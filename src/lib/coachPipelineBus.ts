export type CoachPipelineStage = "idle" | "active" | "done" | "error" | "skipped";

export interface CoachPipelineState {
  stt: CoachPipelineStage;
  coach: CoachPipelineStage;
  tts: CoachPipelineStage;
  sttMs?: number;
  coachMs?: number;
  ttsMs?: number;
  ttsModel?: string;
}

export const IDLE_COACH_PIPELINE: CoachPipelineState = {
  stt: "idle",
  coach: "idle",
  tts: "idle",
};

type Listener = (state: CoachPipelineState) => void;

let pipelineSnapshot: CoachPipelineState = IDLE_COACH_PIPELINE;
const listeners = new Set<Listener>();

export function getCoachPipelineState(): CoachPipelineState {
  return pipelineSnapshot;
}

export function publishCoachPipeline(state: CoachPipelineState): void {
  pipelineSnapshot = state;
  for (const listener of listeners) listener(state);
}

export function subscribeCoachPipeline(listener: Listener): () => void {
  listeners.add(listener);
  listener(pipelineSnapshot);
  return () => listeners.delete(listener);
}
"use client";

import { useEffect, useState } from "react";
import {
  getCoachPipelineState,
  subscribeCoachPipeline,
  type CoachPipelineState,
} from "@/lib/coachPipelineBus";

export function PipelineStrip({ pipeline }: { pipeline: CoachPipelineState }) {
  const stages = [
    { key: "stt", label: "Listening", state: pipeline.stt, ms: pipeline.sttMs },
    { key: "coach", label: "Coaching", state: pipeline.coach, ms: pipeline.coachMs },
    { key: "tts", label: "Speaking", state: pipeline.tts, ms: pipeline.ttsMs },
  ] as const;

  return (
    <div className="grid gap-2 md:grid-cols-3">
      {stages.map((stage) => (
        <div
          key={stage.key}
          className={`rounded-2xl border px-3 py-3 text-xs ${
            stage.state === "done"
              ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
              : stage.state === "active"
                ? "border-[#ea580c]/50 bg-[#ea580c]/10 text-[#fdba74]"
                : stage.state === "error"
                  ? "border-red-400/40 bg-red-500/10 text-red-200"
                  : "border-white/10 bg-white/5 text-[#9b9993]"
          }`}
        >
          <p className="font-semibold">{stage.label}</p>
          <p className="mt-1 uppercase tracking-wider">{stage.state}</p>
          {stage.ms != null ? <p className="mt-0.5 tabular-nums text-[10px]">{stage.ms}ms</p> : null}
        </div>
      ))}
    </div>
  );
}

function useCoachPipelineSubscription(): CoachPipelineState {
  const [pipeline, setPipeline] = useState(getCoachPipelineState);
  useEffect(() => subscribeCoachPipeline(setPipeline), []);
  return pipeline;
}

export function ToolsDeveloperPanel({
  onResetDemo,
}: {
  onResetDemo: () => void;
}) {
  const pipeline = useCoachPipelineSubscription();
  return (
    <div className="mt-4 rounded-2xl border border-white/[0.08] bg-[#111110]/60 p-3">
      <p className="text-sm font-semibold text-[#f5f4f0]">About</p>
      <p className="mt-1 text-xs text-[#9b9993]">
        RepQuest uses Sarvam AI for voice, coaching, and translation while you train.
      </p>
      <p className="mt-2 text-xs text-[#9b9993]">
        Inspired by{" "}
        <a
          href="https://leverage.fit"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[#fdba74] underline-offset-2 hover:underline"
        >
          Leverage (leverage.fit)
        </a>
        . Grades, guides, and the muscle map here are original RepQuest work.
      </p>
      <p className="mt-1 text-[10px] text-[#64748b]">
        Saaras STT · Sarvam coach · Bulbul voice · Mayura translate
      </p>
      <div className="mt-3">
        <PipelineStrip pipeline={pipeline} />
      </div>
      <button
        type="button"
        onClick={onResetDemo}
        className="mt-3 min-h-[44px] w-full rounded-full border border-white/10 px-4 text-xs font-semibold text-[#f5f4f0] hover:border-[#ea580c]"
      >
        Reset demo state
      </button>
    </div>
  );
}
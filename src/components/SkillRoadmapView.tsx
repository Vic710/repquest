"use client";

import {
  CheckCircleIcon,
  CubeIcon,
  MicIcon,
  ShieldIcon,
  TargetIcon,
  VideoIcon,
} from "@/components/Icons";
import { getSkill } from "@/data/skill-tree";
import type { SkillRoadmapEntry, SkillRoadmapStatus } from "@/lib/skillRoadmap";
import type { SkillNode } from "@/lib/types";

function statusLabel(status: SkillRoadmapStatus): string {
  if (status === "unlocked") return "Unlocked";
  if (status === "in_progress") return "In Progress";
  return "Locked";
}

function StatusIcon({
  status,
  verified,
}: {
  status: SkillRoadmapStatus;
  verified: boolean;
}) {
  if (verified) {
    return <ShieldIcon size={16} className="shrink-0 text-[#C8F135]" aria-hidden />;
  }
  if (status === "unlocked") {
    return <CheckCircleIcon size={16} className="shrink-0 text-emerald-400" aria-hidden />;
  }
  if (status === "in_progress") {
    return <TargetIcon size={16} className="shrink-0 text-[#C8F135]" aria-hidden />;
  }
  return <TargetIcon size={16} className="shrink-0 text-[#94A0B4]" aria-hidden />;
}

function progressCaption(entry: SkillRoadmapEntry): string {
  if (entry.targetHoldSeconds) {
    return `${entry.bestHoldSeconds}s / ${entry.targetHoldSeconds}s`;
  }
  if (entry.targetReps) {
    return `${entry.bestReps} / ${entry.targetReps} reps`;
  }
  return `${Math.round(entry.progress * 100)}%`;
}

export function SkillRoadmapView({
  entries,
  selectedNodeId,
  onSelectNode,
  onPractice3D,
  onVerifyVideo,
  onAskCoach,
}: {
  entries: SkillRoadmapEntry[];
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onPractice3D: (node: SkillNode, entry: SkillRoadmapEntry) => void;
  onVerifyVideo: (node: SkillNode, entry: SkillRoadmapEntry) => void;
  onAskCoach: (node: SkillNode) => void;
}) {
  const selected = getSkill(selectedNodeId);
  const selectedEntry = entries.find((e) => e.nodeId === selectedNodeId);

  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {entries.map((entry, index) => {
          const node = getSkill(entry.nodeId);
          if (!node) return null;
          const selectedRow = entry.nodeId === selectedNodeId;
          return (
            <li key={entry.nodeId}>
              <button
                type="button"
                onClick={() => onSelectNode(entry.nodeId)}
                className={`flex w-full flex-col gap-2 rounded-2xl border px-3 py-3 text-left transition sm:flex-row sm:items-center ${
                  selectedRow
                    ? "border-[#C8F135]/40 bg-[#12151C]"
                    : "border-white/[0.08] bg-[#12151C]/60 hover:border-white/15"
                }`}
              >
                <span className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      entry.status === "unlocked"
                        ? "bg-emerald-400/20 text-emerald-300"
                        : entry.status === "in_progress"
                          ? "bg-[#C8F135]/15 text-[#C8F135]"
                          : "bg-white/[0.06] text-[#94A0B4]"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-[#F4F6F8]">{node.name}</span>
                      <StatusIcon status={entry.status} verified={entry.videoVerified} />
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#94A0B4]">
                        {statusLabel(entry.status)}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs text-[#94A0B4]">
                      Target · {entry.benchmarkLabel}
                    </span>
                    <span className="mt-2 block">
                      <span className="flex items-center justify-between text-[10px] uppercase tracking-wide text-[#94A0B4]">
                        <span>Progress</span>
                        <span className="tabular-nums">{progressCaption(entry)}</span>
                      </span>
                      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/10">
                        <span
                          className="block h-full rounded-full bg-[#C8F135] transition-all"
                          style={{ width: `${Math.round(entry.progress * 100)}%` }}
                        />
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {selected && selectedEntry ? (
        <NodeActionBar
          node={selected}
          entry={selectedEntry}
          onPractice3D={() => onPractice3D(selected, selectedEntry)}
          onVerifyVideo={() => onVerifyVideo(selected, selectedEntry)}
          onAskCoach={() => onAskCoach(selected)}
        />
      ) : null}
    </div>
  );
}

function NodeActionBar({
  node,
  entry,
  onPractice3D,
  onVerifyVideo,
  onAskCoach,
}: {
  node: SkillNode;
  entry: SkillRoadmapEntry;
  onPractice3D: () => void;
  onVerifyVideo: () => void;
  onAskCoach: () => void;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#181C25] p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#94A0B4]">
        {node.shortName} · quick actions
      </p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          onClick={onPractice3D}
          className="rq-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold sm:flex-initial"
        >
          <CubeIcon size={16} />
          Practice in 3D
        </button>
        <button
          type="button"
          onClick={onVerifyVideo}
          disabled={!entry.formMovementId}
          className="rq-btn-secondary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold disabled:opacity-40 sm:flex-initial"
        >
          <VideoIcon size={16} />
          Verify with video
        </button>
        <button
          type="button"
          onClick={onAskCoach}
          className="rq-btn-secondary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold sm:flex-initial"
        >
          <MicIcon size={16} />
          Ask coach
        </button>
      </div>
      {!entry.formMovementId ? (
        <p className="mt-2 text-[11px] text-[#94A0B4]">
          Video verify is available for push, pull, squat, dip, and plank patterns on the form
          tab.
        </p>
      ) : null}
    </div>
  );
}
"use client";

import { useEffect, useState } from "react";
import { SkillWebView } from "@/components/SkillWebView";
import type { ProgressLogSlice } from "@/lib/progress";
import { SKILL_WEB_NODES } from "@/lib/skillWeb";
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
import type { SkillWebNodeState } from "@/lib/skillWeb";
import type { SkillNode } from "@/lib/types";
import { getTutorialForSkill, type SkillTutorial } from "@/data/skill-tutorials";
import { TutorialVideoModal } from "@/components/TutorialVideoModal";
import { commitAppScreen } from "@/lib/rqBackNav";
import { useAppScreenHistoryRestore } from "@/lib/useAppScreenHistory";

function statusLabel(status: SkillRoadmapStatus): string {
  if (status === "unlocked") return "Unlocked";
  if (status === "in_progress") return "In Progress";
  if (status === "available") return "Available";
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
    return <CheckCircleIcon size={16} className="shrink-0 text-[#C8F135]" aria-hidden />;
  }
  if (status === "in_progress" || status === "available") {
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

export function SkillRoadmapPanel({
  entries,
  logs,
  masteredNodeIds,
  selectedNodeId,
  onSelectNode,
  onPractice3D,
  onVerifyVideo,
  onAskCoach,
  onQuickLogSet,
  onBossSet,
  viewMode,
  onViewModeChange,
  webNodeId: webNodeIdControlled,
  onWebNodeSelect,
}: {
  entries: SkillRoadmapEntry[];
  logs: ProgressLogSlice[];
  masteredNodeIds: string[];
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
  onPractice3D: (node: SkillNode, entry: SkillRoadmapEntry) => void;
  onVerifyVideo: (node: SkillNode, entry: SkillRoadmapEntry) => void;
  onAskCoach: (node: SkillNode) => void;
  onQuickLogSet?: (input: {
    exerciseId: string;
    exerciseName: string;
    reps: number;
    holdSeconds?: number | null;
  }) => Promise<void>;
  onBossSet?: (node: SkillWebNodeState, entry: SkillRoadmapEntry) => void;
  viewMode?: "web" | "list";
  onViewModeChange?: (mode: "web" | "list") => void;
  webNodeId?: string;
  onWebNodeSelect?: (
    webNodeId: string,
    skillNodeId?: string,
    options?: { recordHistory?: boolean },
  ) => void;
}) {
  const [viewInternal, setViewInternal] = useState<"web" | "list">(() => {
    if (typeof window === "undefined") return "web";
    return window.matchMedia("(max-width: 639px)").matches ? "list" : "web";
  });
  const [webNodeInternal, setWebNodeInternal] = useState("pullup");
  const view = viewMode ?? viewInternal;
  const webNodeId = webNodeIdControlled ?? webNodeInternal;

  useEffect(() => {
    const match = SKILL_WEB_NODES.find((node) => node.skillId === selectedNodeId);
    if (match && webNodeIdControlled == null) setWebNodeInternal(match.id);
  }, [selectedNodeId, webNodeIdControlled]);

  function setView(mode: "web" | "list") {
    if (viewMode == null) setViewInternal(mode);
    onViewModeChange?.(mode);
  }

  function handleWebSelect(id: string, options?: { recordHistory?: boolean }) {
    if (webNodeIdControlled == null) setWebNodeInternal(id);
    const def = SKILL_WEB_NODES.find((node) => node.id === id);
    if (onWebNodeSelect) {
      onWebNodeSelect(id, def?.skillId, options);
    } else if (def?.skillId) {
      onSelectNode(def.skillId);
    }
  }

  return (
    <div className="overflow-x-hidden">
      <div className="mb-4 flex rounded-xl border border-white/[0.08] bg-[#0A0C10]/50 p-1">
        <button
          type="button"
          onClick={() => setView("web")}
          className={`min-h-[44px] flex-1 rounded-lg px-3 text-sm font-semibold ${
            view === "web" ? "bg-[#C8F135] text-[#0A0C10]" : "text-[#c5d0e0]"
          }`}
        >
          Skill Web
        </button>
        <button
          type="button"
          onClick={() => setView("list")}
          className={`min-h-[44px] flex-1 rounded-lg px-3 text-sm font-semibold ${
            view === "list" ? "bg-[#C8F135] text-[#0A0C10]" : "text-[#c5d0e0]"
          }`}
        >
          List
        </button>
      </div>

      {view === "web" ? (
        <SkillWebView
          logs={logs}
          masteredNodeIds={masteredNodeIds}
          selectedNodeId={webNodeId}
          onSelectNode={handleWebSelect}
          onPractice3D={onPractice3D}
          onVerifyVideo={onVerifyVideo}
          onAskCoach={onAskCoach}
          onQuickLogSet={onQuickLogSet}
          onBossSet={onBossSet}
        />
      ) : (
        <SkillRoadmapView
          entries={entries}
          selectedNodeId={selectedNodeId}
          onSelectNode={onSelectNode}
          onPractice3D={onPractice3D}
          onVerifyVideo={onVerifyVideo}
          onAskCoach={onAskCoach}
        />
      )}
    </div>
  );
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
  const [actionsOpenId, setActionsOpenId] = useState<string | null>(null);
  const [activeTutorial, setActiveTutorial] = useState<SkillTutorial | null>(null);

  useAppScreenHistoryRestore((state) => {
    if (state.rqSkillsListActions !== undefined) {
      setActionsOpenId(state.rqSkillsListActions);
    }
  });

  function toggleListActions(nodeId: string | null) {
    setActionsOpenId(nodeId);
    commitAppScreen({
      rqTab: "tree",
      rqSkillsMode: "list",
      rqSkillsListActions: nodeId,
      rqSkillNode: nodeId ?? selectedNodeId,
    });
  }

  return (
    <>
    <ol className="space-y-2">
      {entries.map((entry, index) => {
        const node = getSkill(entry.nodeId);
        if (!node) return null;
        const selectedRow = entry.nodeId === selectedNodeId;
        const actionsOpen = actionsOpenId === entry.nodeId;
        const tutorial = getTutorialForSkill(entry.nodeId) ?? getTutorialForSkill(node.name);
        return (
          <li key={entry.nodeId}>
            <div
              className={`overflow-hidden rounded-2xl border transition ${
                selectedRow
                  ? "border-[#C8F135]/40 bg-[#12151C]"
                  : "border-white/[0.08] bg-[#12151C]/60"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  onSelectNode(entry.nodeId);
                  toggleListActions(actionsOpen ? null : entry.nodeId);
                }}
                className="flex w-full flex-col gap-2 px-3 py-3 text-left hover:border-white/15"
              >
                <span className="flex min-w-0 flex-1 items-start gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      entry.status === "unlocked"
                        ? "bg-[var(--accent-soft)] text-[#C8F135]"
                        : entry.status === "in_progress" || entry.status === "available"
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
                      {tutorial ? (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            setActiveTutorial(tutorial);
                          }}
                          className="ml-auto rounded-lg border border-[#C8F135]/40 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[#C8F135]"
                        >
                          Tutorial
                        </button>
                      ) : null}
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
                          className="block h-full rounded-full bg-[#C8F135] transition-[width]"
                          style={{ width: `${Math.round(entry.progress * 100)}%` }}
                        />
                      </span>
                    </span>
                  </span>
                </span>
              </button>
              {actionsOpen ? (
                <NodeActionBar
                  node={node}
                  entry={entry}
                  onPractice3D={() => onPractice3D(node, entry)}
                  onVerifyVideo={() => onVerifyVideo(node, entry)}
                  onAskCoach={() => onAskCoach(node)}
                />
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
    {activeTutorial ? (
      <TutorialVideoModal tutorial={activeTutorial} onClose={() => setActiveTutorial(null)} />
    ) : null}
    </>
  );
}

function NodeActionBar({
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
    <div className="border-t border-white/[0.08] px-3 pb-3 pt-2">
      <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#94A0B4]">
        Quick actions
      </p>
      <div className="mt-2 flex w-full max-w-full flex-col gap-2">
        <button
          type="button"
          onClick={onPractice3D}
          className="rq-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold"
        >
          <CubeIcon size={16} />
          Practice in 3D
        </button>
        <button
          type="button"
          onClick={onVerifyVideo}
          disabled={!entry.formMovementId}
          className="rq-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold disabled:opacity-40"
        >
          <VideoIcon size={16} />
          Verify with video
        </button>
        <button
          type="button"
          onClick={onAskCoach}
          className="rq-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold"
        >
          <MicIcon size={16} />
          Ask coach
        </button>
      </div>
      {!entry.formMovementId ? (
        <p className="mt-2 text-[11px] leading-snug text-[#94A0B4]">
          Video verify works for push, pull, squat, dip, and plank on the Form tab.
        </p>
      ) : null}
    </div>
  );
}
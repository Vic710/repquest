"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircleIcon,
  CubeIcon,
  MicIcon,
  ShieldIcon,
  TargetIcon,
  VideoIcon,
} from "@/components/Icons";
import { getSkill } from "@/data/skill-tree";
import type { ProgressLogSlice } from "@/lib/progress";
import type { SkillRoadmapEntry } from "@/lib/skillRoadmap";
import {
  SKILL_WEB_HEIGHT,
  SKILL_WEB_WIDTH,
  buildSkillWebGraph,
  getNextRecommendedNode,
  getRelatedNodeIds,
  roadmapEntryFromWebNode,
  resolveSkillNodeForWeb,
  SKILL_WEB_NODES,
  type SkillWebBranch,
  type SkillWebGraph,
  type SkillWebNodeState,
} from "@/lib/skillWeb";
import { fuzzyRank, prepareQueryTokens } from "@/lib/fuzzySearch";
import type { SkillNode } from "@/lib/types";
import { getTutorialForSkill, type SkillTutorial } from "@/data/skill-tutorials";
import { TutorialVideoModal } from "@/components/TutorialVideoModal";
import { MuscleMap } from "@/components/MuscleMap";
import { guideForSkill } from "@/data/skill-guides";
import {
  formatBodyMetricsLabel,
  gradeForSkill,
  type BodyMetrics,
} from "@/lib/skillGrades";
import { musclesForSkill } from "@/lib/skillMuscles";

const PILLAR_FILTERS: Array<{ id: SkillWebBranch | "all"; label: string }> = [
  { id: "all", label: "All" },
  { id: "pull", label: "Pull" },
  { id: "push", label: "Push" },
  { id: "core", label: "Core" },
  { id: "legs", label: "Legs" },
  { id: "skills", label: "Skills" },
];

function skillNodeFromWeb(node: SkillWebNodeState): SkillNode | null {
  if (node.skillId) return getSkill(node.skillId) ?? null;
  const def = SKILL_WEB_NODES.find((entry) => entry.id === node.id);
  return def ? resolveSkillNodeForWeb(def) : null;
}

function progressLabel(node: SkillWebNodeState): string {
  if (node.unit === "seconds") return `${node.currentBest}s / ${node.target}s`;
  return `${node.currentBest} / ${node.target} reps`;
}

const MOBILE_SKILL_WEB_ZOOM = 1.85;
const ZOOM_MIN = 0.55;
const ZOOM_MAX = 2.6;

function shortNodeLabel(label: string, maxChars: number): string {
  if (label.length <= maxChars) return label;
  const chunk = label.slice(0, maxChars);
  const breakAt = chunk.lastIndexOf(" ");
  if (breakAt > 5) return `${label.slice(0, breakAt)}…`;
  return `${label.slice(0, maxChars - 1)}…`;
}

function pointerDistance(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function panOffsetForNode(
  node: SkillWebNodeState,
  container: HTMLDivElement,
  zoom: number,
): { x: number; y: number } {
  const rect = container.getBoundingClientRect();
  const scaleX = rect.width / SKILL_WEB_WIDTH;
  const scaleY = rect.height / SKILL_WEB_HEIGHT;
  const cx = SKILL_WEB_WIDTH / 2;
  const cy = SKILL_WEB_HEIGHT / 2;
  return {
    x: (cx - node.x) * scaleX * zoom,
    y: (cy - node.y) * scaleY * zoom,
  };
}

export function SkillWebView({
  logs,
  masteredNodeIds,
  selectedNodeId,
  onSelectNode,
  onPractice3D,
  onVerifyVideo,
  onAskCoach,
  onQuickLogSet,
  onBossSet,
  bodyMetrics,
}: {
  logs: ProgressLogSlice[];
  masteredNodeIds: string[];
  selectedNodeId: string;
  bodyMetrics?: Partial<BodyMetrics> | null;
  onSelectNode: (nodeId: string, options?: { recordHistory?: boolean }) => void;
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
}) {
  const graph = useMemo(
    () => buildSkillWebGraph(logs, masteredNodeIds),
    [logs, masteredNodeIds],
  );
  const [pillar, setPillar] = useState<SkillWebBranch | "all">("all");
  const [skillSearch, setSkillSearch] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panSmooth, setPanSmooth] = useState(false);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const panStartRef = useRef<{
    panX: number;
    panY: number;
    originX: number;
    originY: number;
  } | null>(null);
  const pinchStartRef = useRef<{
    distance: number;
    zoom: number;
    panX: number;
    panY: number;
    midX: number;
    midY: number;
  } | null>(null);
  const panRef = useRef(pan);
  const zoomRef = useRef(zoom);
  const containerRef = useRef<HTMLDivElement>(null);
  const mobileFocusedRef = useRef(false);
  const [activeTutorial, setActiveTutorial] = useState<SkillTutorial | null>(null);

  const nextRecommended = useMemo(() => getNextRecommendedNode(graph), [graph]);

  const focusNodeOnCanvas = useCallback(
    (node: SkillWebNodeState, zoomOverride?: number) => {
      const el = containerRef.current;
      const activeZoom = zoomOverride ?? zoom;
      if (!el) {
        onSelectNode(node.id, { recordHistory: true });
        return;
      }
      setPanSmooth(true);
      setPan(panOffsetForNode(node, el, activeZoom));
      onSelectNode(node.id, { recordHistory: true });
      window.setTimeout(() => setPanSmooth(false), 420);
    },
    [onSelectNode, zoom],
  );

  useLayoutEffect(() => {
    if (typeof window === "undefined") return;
    const mobile = window.matchMedia("(max-width: 639px)").matches;
    if (!mobile || !nextRecommended || mobileFocusedRef.current) return;

    const focusNextOnMobile = () => {
      const el = containerRef.current;
      if (!el) return false;
      const { width, height } = el.getBoundingClientRect();
      if (width < 48 || height < 48) return false;
      mobileFocusedRef.current = true;
      setZoom(MOBILE_SKILL_WEB_ZOOM);
      setPan(panOffsetForNode(nextRecommended, el, MOBILE_SKILL_WEB_ZOOM));
      onSelectNode(nextRecommended.id, { recordHistory: false });
      return true;
    };

    if (focusNextOnMobile()) return undefined;

    const el = containerRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver(() => {
      if (focusNextOnMobile()) observer.disconnect();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [graph, nextRecommended, onSelectNode]);

  useEffect(() => {
    const focus =
      nextRecommended ??
      graph.nodes.find((node) => node.id !== "foundation") ??
      graph.nodes[0];
    if (!focus) return;
    if (graph.nodeById.has(selectedNodeId)) return;
    onSelectNode(focus.id, { recordHistory: false });
  }, [graph, nextRecommended, onSelectNode, selectedNodeId]);

  const selected =
    graph.nodeById.get(selectedNodeId) ??
    nextRecommended ??
    graph.nodes.find((node) => node.id !== "foundation") ??
    graph.nodes[0];
  const related = useMemo(
    () => (selected ? new Set(getRelatedNodeIds(graph, selected.id)) : new Set<string>()),
    [graph, selected],
  );

  const visibleNodes = useMemo(() => {
    const byPillar =
      pillar === "all"
        ? graph.nodes
        : graph.nodes.filter((node) => node.branch === pillar || node.id === "foundation");
    if (prepareQueryTokens(skillSearch).length === 0) return byPillar;
    const ranked = fuzzyRank(
      byPillar.filter((node) => node.id !== "foundation"),
      skillSearch,
      {
        getFields: (node) => {
          const def = SKILL_WEB_NODES.find((entry) => entry.id === node.id);
          return [
            { text: node.label, weight: 1.25 },
            { text: node.branch, weight: 0.4 },
            { text: node.benchmarkLabel, weight: 0.45 },
            { text: (def?.extraAliases ?? []).join(" "), weight: 1.05 },
          ];
        },
        minScore: 28,
        requireAllTokens: true,
      },
    ).map((entry) => entry.item);
    const foundation = byPillar.find((node) => node.id === "foundation");
    return foundation ? [foundation, ...ranked] : ranked;
  }, [graph.nodes, pillar, skillSearch]);

  useEffect(() => {
    panRef.current = pan;
  }, [pan]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    setPanSmooth(false);
    const points = [...pointersRef.current.values()];
    if (points.length === 1) {
      panStartRef.current = {
        panX: panRef.current.x,
        panY: panRef.current.y,
        originX: event.clientX,
        originY: event.clientY,
      };
      pinchStartRef.current = null;
    } else if (points.length === 2) {
      panStartRef.current = null;
      const [a, b] = points;
      pinchStartRef.current = {
        distance: pointerDistance(a, b),
        zoom: zoomRef.current,
        panX: panRef.current.x,
        panY: panRef.current.y,
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
    }
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const points = [...pointersRef.current.values()];
    if (points.length >= 2 && pinchStartRef.current) {
      const [a, b] = points;
      const dist = pointerDistance(a, b);
      const scale = dist / pinchStartRef.current.distance;
      const nextZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, pinchStartRef.current.zoom * scale));
      setZoom(nextZoom);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      setPan({
        x: pinchStartRef.current.panX + (midX - pinchStartRef.current.midX),
        y: pinchStartRef.current.panY + (midY - pinchStartRef.current.midY),
      });
      return;
    }
    if (points.length === 1 && panStartRef.current) {
      setPan({
        x: panStartRef.current.panX + (event.clientX - panStartRef.current.originX),
        y: panStartRef.current.panY + (event.clientY - panStartRef.current.originY),
      });
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    pointersRef.current.delete(event.pointerId);
    if (pointersRef.current.size < 2) pinchStartRef.current = null;
    if (pointersRef.current.size === 0) {
      panStartRef.current = null;
      return;
    }
    if (pointersRef.current.size === 1) {
      const point = [...pointersRef.current.values()][0];
      panStartRef.current = {
        panX: panRef.current.x,
        panY: panRef.current.y,
        originX: point.x,
        originY: point.y,
      };
    }
  };

  const fitView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    mobileFocusedRef.current = false;
  }, []);

  const zoomIn = () => setZoom((value) => Math.min(ZOOM_MAX, value + 0.15));
  const zoomOut = () => setZoom((value) => Math.max(ZOOM_MIN, value - 0.15));

  const entry = selected ? roadmapEntryFromWebNode(selected, logs, masteredNodeIds) : null;
  const skillNode = useMemo(() => {
    if (!selected || selected.id === "foundation") return null;
    const resolved = skillNodeFromWeb(selected);
    if (resolved) return resolved;
    const def = SKILL_WEB_NODES.find((node) => node.id === selected.id);
    return def ? resolveSkillNodeForWeb(def) : null;
  }, [selected]);
  const selectedTutorial = useMemo(() => {
    if (!selected) return null;
    return getTutorialForSkill(selected.skillId ?? selected.id);
  }, [selected]);

  return (
    <div className="space-y-3 overflow-x-hidden">
      <p className="text-[11px] text-[#9b9993]">
        Grades A–H+ · {formatBodyMetricsLabel(bodyMetrics)}
      </p>
      <input
        type="search"
        value={skillSearch}
        onChange={(event) => setSkillSearch(event.target.value)}
        aria-label="Search skills on the web"
        placeholder="Search skills (e.g. hspu, lsit, muscle up)"
        className="min-h-[44px] w-full rounded-2xl border border-white/[0.08] bg-[#191918] px-3 py-2 text-sm"
      />
      <div className="flex flex-wrap items-center gap-2">
        {PILLAR_FILTERS.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => setPillar(filter.id)}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
              pillar === filter.id
                ? "bg-[#ea580c] text-white"
                : "border border-white/[0.08] text-[#c5d0e0]"
            }`}
          >
            {filter.label}
          </button>
        ))}
        {nextRecommended ? (
          <button
            type="button"
            onClick={() => focusNodeOnCanvas(nextRecommended)}
            className="min-h-[44px] rounded-full border border-[#ea580c]/35 bg-[#ea580c]/10 px-3 py-2 text-xs font-semibold text-[#ea580c]"
          >
            Next up: {nextRecommended.label}
          </button>
        ) : (
          <span className="min-h-[44px] rounded-full border border-white/[0.06] px-3 py-2 text-xs font-medium text-[#9b9993]">
            Next unlock
          </span>
        )}
      </div>

      <div
        ref={containerRef}
        className="skill-web-surface relative h-[min(52vh,420px)] w-full max-w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#080A0E]"
        data-no-tab-swipe=""
        style={{
          backgroundImage:
            "radial-gradient(ellipse at center, rgba(234, 88, 12, 0.14) 0%, transparent 55%)",
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={onPointerUp}
        onWheel={(event) => {
          event.preventDefault();
          setPanSmooth(false);
          setZoom((value) => {
            const factor = event.deltaY > 0 ? 0.94 : 1.06;
            return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, value * factor));
          });
        }}
      >
        <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1">
          <button
            type="button"
            onClick={zoomOut}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/[0.12] bg-black/55 text-sm font-bold backdrop-blur-sm"
            aria-label="Zoom out"
          >
            −
          </button>
          <button
            type="button"
            onClick={zoomIn}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/[0.12] bg-black/55 text-sm font-bold backdrop-blur-sm"
            aria-label="Zoom in"
          >
            +
          </button>
          <button
            type="button"
            onClick={fitView}
            className="min-h-[44px] rounded-full border border-white/[0.12] bg-black/55 px-3 text-xs font-semibold backdrop-blur-sm"
          >
            Fit
          </button>
        </div>
        <svg
          viewBox={`0 0 ${SKILL_WEB_WIDTH} ${SKILL_WEB_HEIGHT}`}
          className="h-full w-full max-w-full"
          role="img"
          aria-label="Calisthenics skill constellation"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "center center",
            transition: panSmooth ? "transform 0.38s ease-out" : undefined,
          }}
        >
          <defs>
            <filter id="skill-glow-accent" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#111110" floodOpacity="0.85" />
            </filter>
            <filter id="skill-glow-emerald" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#111110" floodOpacity="0.85" />
            </filter>
            <filter id="skill-glow-gold" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#111110" floodOpacity="0.85" />
            </filter>
            <filter id="skill-glow-stone" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="0" stdDeviation="2" floodColor="#111110" floodOpacity="0.85" />
            </filter>
          </defs>
          <SkillWebEdges graph={graph} visible={visibleNodes} selectedId={selected?.id} related={related} />
          {visibleNodes.map((node) => (
            <SkillWebNodeGlyph
              key={node.id}
              node={node}
              selected={node.id === selected?.id}
              highlighted={related.has(node.id)}
              recommended={nextRecommended?.id === node.id}
              grade={
                node.id === "foundation"
                  ? null
                  : gradeForSkill(node.id, bodyMetrics).effectiveGrade
              }
              onSelect={() => onSelectNode(node.id)}
            />
          ))}
        </svg>
      </div>

      {selected?.id === "foundation" && entry && selectedTutorial ? (
        <article className="rounded-2xl border border-white/[0.08] bg-[#191918] p-4">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">Hub</p>
          <h3 className="text-lg font-semibold text-[#f5f4f0]">{selected.label}</h3>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#111110]/60 px-3 py-2.5">
            <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c5d0e0]">
              {selectedTutorial.creator}
            </span>
            <button
              type="button"
              onClick={() => setActiveTutorial(selectedTutorial)}
              className="min-h-[40px] flex-1 rounded-lg bg-[#ea580c] px-3 text-xs font-semibold text-white sm:flex-none"
            >
              Watch tutorial
            </button>
          </div>
        </article>
      ) : null}

      {selected && entry && skillNode && selected.id !== "foundation" ? (
        <SkillWebInspector
          node={selected}
          entry={entry}
          graph={graph}
          tutorial={selectedTutorial}
          onWatchTutorial={() => {
            if (selectedTutorial) setActiveTutorial(selectedTutorial);
          }}
          onSelectNode={onSelectNode}
          onPractice3D={() => onPractice3D(skillNode, entry)}
          onVerifyVideo={() => onVerifyVideo(skillNode, entry)}
          onAskCoach={() => onAskCoach(skillNode)}
          onQuickLogSet={onQuickLogSet}
          onBossSet={() => onBossSet?.(selected, entry)}
          bodyMetrics={bodyMetrics}
        />
      ) : null}

      {activeTutorial ? (
        <TutorialVideoModal tutorial={activeTutorial} onClose={() => setActiveTutorial(null)} />
      ) : null}
    </div>
  );
}

function SkillWebEdges({
  graph,
  visible,
  selectedId,
  related,
}: {
  graph: SkillWebGraph;
  visible: SkillWebNodeState[];
  selectedId?: string;
  related: Set<string>;
}) {
  const visibleIds = new Set(visible.map((node) => node.id));
  return (
    <g>
      {graph.edges.map((edge) => {
        if (!visibleIds.has(edge.from) || !visibleIds.has(edge.to)) return null;
        const from = graph.nodeById.get(edge.from);
        const to = graph.nodeById.get(edge.to);
        if (!from || !to) return null;
        const activePath =
          selectedId &&
          (edge.from === selectedId ||
            edge.to === selectedId ||
            related.has(edge.from) ||
            related.has(edge.to));
        const unlocked =
          from.status === "unlocked" &&
          (to.status === "unlocked" ||
            to.status === "in_progress" ||
            to.status === "available");
        const dashed = to.status === "locked";
        const stroke = activePath
          ? "#ea580c"
          : unlocked
            ? "rgba(234, 88, 12, 0.45)"
            : "rgba(255,255,255,0.16)";
        const path = bezierPath(from.x, from.y, to.x, to.y);
        return (
          <path
            key={`${edge.from}-${edge.to}`}
            d={path}
            fill="none"
            stroke={stroke}
            strokeWidth={activePath ? 2.5 : 1.75}
            strokeDasharray={dashed ? "6 6" : undefined}
            opacity={activePath ? 1 : 0.85}
          />
        );
      })}
    </g>
  );
}

function bezierPath(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const cx1 = mx;
  const cy1 = y1;
  const cx2 = mx;
  const cy2 = y2;
  return `M ${x1} ${y1} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${x2} ${y2}`;
}

function SkillWebNodeGlyph({
  node,
  selected,
  highlighted,
  recommended,
  grade,
  onSelect,
}: {
  node: SkillWebNodeState;
  selected: boolean;
  highlighted: boolean;
  recommended?: boolean;
  grade?: string | null;
  onSelect: () => void;
}) {
  const radius = node.id === "foundation" ? 26 : 18;
  const isElite =
    node.branch === "skills" ||
    /muscle|lever|handstand|planche|front lever/i.test(node.label);
  const fill =
    node.status === "unlocked"
      ? "#2e9e5b"
      : node.status === "in_progress" || node.status === "available"
        ? "#191918"
        : "#1A1F2B";
  const glowFilter =
    node.status === "unlocked"
      ? "url(#skill-glow-emerald)"
      : selected || recommended
        ? "url(#skill-glow-accent)"
        : isElite
          ? "url(#skill-glow-stone)"
          : node.target >= 10 && node.unit === "reps"
            ? "url(#skill-glow-gold)"
            : undefined;
  const stroke =
    selected || highlighted
      ? "#ea580c"
      : node.status === "locked"
        ? "rgba(255,255,255,0.16)"
        : "rgba(234, 88, 12, 0.14)";
  const progressArc =
    node.status === "in_progress"
      ? node.progress
      : node.status === "unlocked"
        ? 1
        : 0;
  const circumference = 2 * Math.PI * (radius + 4);
  const dash = circumference * progressArc;

  return (
    <g
      role="button"
      tabIndex={0}
      onClick={(event) => {
        event.stopPropagation();
        onSelect();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className="cursor-pointer"
    >
      {node.status === "in_progress" || node.status === "available" ? (
        <circle
          cx={node.x}
          cy={node.y}
          r={radius + 4}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={3}
        />
      ) : null}
      {progressArc > 0 && node.status !== "locked" ? (
        <circle
          cx={node.x}
          cy={node.y}
          r={radius + 4}
          fill="none"
          stroke="#ea580c"
          strokeWidth={3}
          strokeDasharray={`${dash} ${circumference}`}
          transform={`rotate(-90 ${node.x} ${node.y})`}
        />
      ) : null}
      <circle
        cx={node.x}
        cy={node.y}
        r={radius}
        fill={fill}
        stroke={stroke}
        strokeWidth={selected ? 2.5 : 1.75}
        style={glowFilter ? { filter: glowFilter } : undefined}
      />
      {grade ? (
        <text
          x={node.x}
          y={node.y + 4}
          textAnchor="middle"
          fill={node.status === "unlocked" ? "#f5f4f0" : "#fdba74"}
          fontSize={node.id === "foundation" ? 11 : 10}
          fontWeight={700}
        >
          {grade}
        </text>
      ) : null}
      {node.verified ? (
        <circle cx={node.x + radius - 4} cy={node.y - radius + 4} r={4} fill="#ea580c" stroke="#111110" strokeWidth={1} />
      ) : null}
      {(() => {
        const showFull = selected || highlighted || node.status === "in_progress" || node.status === "available";
        const labelText = showFull ? node.label : shortNodeLabel(node.label, 18);
        const labelWidth = Math.min(showFull ? 204 : 156, labelText.length * (showFull ? 6.2 : 6.5) + 18);
        const labelY = node.y + radius + 14;
        const labelFontSize = showFull ? 12 : 12;
        return (
          <>
            <rect
              x={node.x - labelWidth / 2}
              y={labelY - 11}
              width={labelWidth}
              height={showFull && labelText.length > 18 ? 32 : 18}
              rx={8}
              fill="rgba(10,12,16,0.88)"
            />
            <text
              x={node.x}
              y={labelY}
              textAnchor="middle"
              fill={node.status === "locked" ? "#9b9993" : "#f4f6f8"}
              fontSize={labelFontSize}
              fontWeight={600}
            >
              {showFull && labelText.length > 22 ? (
                <>
                  <tspan x={node.x} dy={0}>
                    {labelText.slice(0, Math.ceil(labelText.length / 2)).trim()}
                  </tspan>
                  <tspan x={node.x} dy={12}>
                    {labelText.slice(Math.ceil(labelText.length / 2)).trim()}
                  </tspan>
                </>
              ) : (
                labelText
              )}
            </text>
          </>
        );
      })()}
    </g>
  );
}

function SkillWebInspector({
  node,
  entry,
  graph,
  tutorial,
  onWatchTutorial,
  onSelectNode,
  onPractice3D,
  onVerifyVideo,
  onAskCoach,
  onQuickLogSet,
  onBossSet,
  bodyMetrics,
}: {
  node: SkillWebNodeState;
  entry: SkillRoadmapEntry;
  graph: SkillWebGraph;
  tutorial: SkillTutorial | null;
  onWatchTutorial: () => void;
  onSelectNode: (id: string) => void;
  onPractice3D: () => void;
  onVerifyVideo: () => void;
  onAskCoach: () => void;
  onQuickLogSet?: (input: {
    exerciseId: string;
    exerciseName: string;
    reps: number;
    holdSeconds?: number | null;
  }) => Promise<void>;
  onBossSet?: () => void;
  bodyMetrics?: Partial<BodyMetrics> | null;
}) {
  const status =
    node.status === "unlocked"
      ? "Unlocked"
      : node.status === "in_progress"
        ? "In Progress"
        : node.status === "available"
          ? "Available"
          : "Locked";
  const pillar = node.branch === "foundation" ? "Hub" : node.branch;

  return (
    <article className="rounded-2xl border border-white/[0.08] bg-[#191918] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">{pillar}</p>
          <h3 className="text-lg font-semibold text-[#f5f4f0]">{node.label}</h3>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold">
          {node.verified ? <ShieldIcon size={16} className="text-[#ea580c]" /> : null}
          {node.status === "unlocked" ? (
            <CheckCircleIcon size={16} className="text-[#ea580c]" />
          ) : (
            <TargetIcon size={16} className="text-[#ea580c]" />
          )}
          <span>{status}</span>
          {node.verified ? <span className="text-[#ea580c]">Verified</span> : null}
        </div>
      </div>

      <p className="mt-2 text-xs text-[#9b9993]">Target · {entry.benchmarkLabel}</p>
      {(() => {
        const grade = gradeForSkill(node.id, bodyMetrics);
        const guide = guideForSkill(node.id);
        return (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#ea580c]/15 px-2 py-1 text-xs font-bold text-[#fdba74]">
                Grade {grade.effectiveGrade}
              </span>
              {grade.adjusted ? (
                <span className="text-[11px] text-[#9b9993]">
                  Base {grade.baseGrade} · adjusted for height and weight
                </span>
              ) : (
                <span className="text-[11px] text-[#9b9993]">
                  {grade.leverageDependent ? "Leverage skill" : "Standard grade"}
                </span>
              )}
            </div>
            {guide ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#111110]/60 px-3 py-2.5 text-xs text-[#c5d0e0]">
                <p>{guide.summary}</p>
                <p className="mt-1 text-[#9b9993]">{guide.setup}</p>
                <p className="mt-1 text-[#9b9993]">{guide.finish}</p>
              </div>
            ) : null}
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">
                Muscles
              </p>
              <MuscleMap muscles={musclesForSkill(node.id)} compact />
            </div>
          </div>
        );
      })()}

      {tutorial ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-[#111110]/60 px-3 py-2.5">
          <span className="rounded-full border border-white/[0.1] bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c5d0e0]">
            {tutorial.creator}
          </span>
          <button
            type="button"
            onClick={onWatchTutorial}
            className="min-h-[40px] flex-1 rounded-lg bg-[#ea580c] px-3 text-xs font-semibold text-white sm:flex-none"
          >
            Watch tutorial
          </button>
        </div>
      ) : null}

      <div className="mt-2">
        <div className="flex justify-between text-[10px] uppercase tracking-wide text-[#9b9993]">
          <span>Progress</span>
          <span className="tabular-nums">{progressLabel(node)}</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-xl bg-[#ea580c] transition-[width]"
            style={{ width: `${Math.round(node.progress * 100)}%` }}
          />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="text-[10px] font-semibold uppercase text-[#9b9993]">Prerequisites</span>
        {node.prerequisiteIds.filter((id) => id !== "foundation").map((id) => (
          <Chip key={id} label={graph.nodeById.get(id)?.label ?? id} onClick={() => onSelectNode(id)} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <span className="text-[10px] font-semibold uppercase text-[#9b9993]">Unlocks next</span>
        {node.unlocksNextIds.map((id) => (
          <Chip key={id} label={graph.nodeById.get(id)?.label ?? id} onClick={() => onSelectNode(id)} />
        ))}
      </div>

      {onQuickLogSet && node.id !== "foundation" ? (
        <SkillWebQuickLog
          node={node}
          exerciseId={node.skillId ?? node.id}
          onQuickLogSet={onQuickLogSet}
        />
      ) : null}

      <div className="mt-4 flex w-full flex-col gap-2">
        {onBossSet && entry.formMovementId ? (
          <button
            type="button"
            onClick={onBossSet}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#ea580c]/45 bg-[#ea580c]/10 px-3 text-xs font-semibold text-[#ea580c]"
          >
            Boss set
          </button>
        ) : null}
        <button
          type="button"
          onClick={onPractice3D}
          className="rq-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold"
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
    </article>
  );
}

function SkillWebQuickLog({
  node,
  exerciseId,
  onQuickLogSet,
}: {
  node: SkillWebNodeState;
  exerciseId: string;
  onQuickLogSet: (input: {
    exerciseId: string;
    exerciseName: string;
    reps: number;
    holdSeconds?: number | null;
  }) => Promise<void>;
}) {
  const isHold = node.unit === "seconds";
  const seedValue = Math.max(1, node.currentBest || node.target || 1);
  const [value, setValue] = useState(seedValue);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setValue(Math.max(1, node.currentBest || node.target || 1));
    setError(null);
  }, [node.id, node.currentBest, node.target]);

  const stepDown = () => setValue((v) => Math.max(1, v - 1));
  const stepUp = () => setValue((v) => Math.min(isHold ? 300 : 99, v + 1));

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await onQuickLogSet({
        exerciseId,
        exerciseName: node.label,
        reps: isHold ? 0 : value,
        holdSeconds: isHold ? value : null,
      });
    } catch {
      setError("Could not log this set.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-white/[0.06] bg-[#111110] p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">Log a set</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <div className="flex min-h-[44px] items-center rounded-xl border border-white/[0.08] bg-[#191918]">
          <button
            type="button"
            onClick={stepDown}
            className="flex h-11 w-11 items-center justify-center text-lg font-bold text-[#ea580c]"
            aria-label="Decrease"
          >
            −
          </button>
          <input
            type="number"
            min={1}
            max={isHold ? 300 : 99}
            value={value}
            onChange={(event) => setValue(Math.max(1, Number(event.target.value) || 1))}
            className="w-16 bg-transparent text-center text-base font-semibold tabular-nums text-[#f5f4f0] outline-none focus-visible:ring-2 focus-visible:ring-[#ea580c]"
            aria-label={isHold ? "Hold seconds" : "Reps"}
          />
          <button
            type="button"
            onClick={stepUp}
            className="flex h-11 w-11 items-center justify-center text-lg font-bold text-[#ea580c]"
            aria-label="Increase"
          >
            +
          </button>
        </div>
        <span className="text-xs text-[#9b9993]">{isHold ? "seconds" : "reps"}</span>
        <button
          type="button"
          disabled={busy}
          onClick={() => void submit()}
          className="ml-auto min-h-[44px] basis-full w-full flex-1 rounded-xl bg-[#ea580c] px-4 text-sm font-semibold text-white disabled:opacity-50 sm:flex-none sm:basis-auto sm:w-auto"
        >
          {busy ? "Saving…" : "Log set"}
        </button>
      </div>
      {error ? <p className="mt-2 text-xs text-rose-400">{error}</p> : null}
    </div>
  );
}

function Chip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#e2e8f0] hover:border-[#ea580c]/35"
    >
      {label}
    </button>
  );
}
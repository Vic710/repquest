"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type TouchEvent,
} from "react";
import {
  horizontalScrollerBlocksSwipe,
  shouldIgnoreTabSwipeStart,
} from "@/lib/tabSwipe/guards";
import {
  applyRubberBand,
  evaluateAxisLock,
  shouldCommitSwipe,
  swipeTargetIndex,
  tabSlideDirection,
} from "@/lib/tabSwipe/physics";

const SLIDE_MS = 270;
const SLIDE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

interface TouchTrack {
  id: number;
  startX: number;
  startY: number;
  startTime: number;
  lastX: number;
  target: EventTarget | null;
}

export interface InstaTabSwipeViewportProps {
  activeIndex: number;
  tabCount: number;
  disabled?: boolean;
  onIndexCommit: (index: number) => void;
  renderPanel: (index: number, visible: boolean) => ReactNode;
  className?: string;
}

export function InstaTabSwipeViewport({
  activeIndex,
  tabCount,
  disabled = false,
  onIndexCommit,
  renderPanel,
  className,
}: InstaTabSwipeViewportProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [dragPx, setDragPx] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [displayIndex, setDisplayIndex] = useState(activeIndex);
  const [transition, setTransition] = useState<string>("none");
  const touchRef = useRef<TouchTrack | null>(null);
  const axisRef = useRef<"pending" | "horizontal" | "vertical" | null>(null);
  const prevActiveRef = useRef(activeIndex);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    reducedMotionRef.current =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 0;
      setWidth(w);
    });
    ro.observe(stage);
    setWidth(stage.clientWidth);
    return () => ro.disconnect();
  }, []);

  const setOffsetPx = useCallback(
    (offset: number, withTransition: boolean) => {
      if (withTransition && !reducedMotionRef.current) {
        setTransition(`transform ${SLIDE_MS}ms ${SLIDE_EASE}`);
      } else {
        setTransition("none");
      }
      setDragPx(offset);
    },
    [],
  );

  useEffect(() => {
    if (axisRef.current === "horizontal" || animating) return;
    if (prevActiveRef.current === activeIndex) return;
    const from = prevActiveRef.current;
    const dir = tabSlideDirection(from, activeIndex);
    prevActiveRef.current = activeIndex;
    if (reducedMotionRef.current || width <= 0) {
      setDisplayIndex(activeIndex);
      setOffsetPx(0, false);
      return;
    }
    setAnimating(true);
    setDisplayIndex(from);
    const startOffset = -dir * width;
    setTransition("none");
    setDragPx(startOffset);
    requestAnimationFrame(() => {
      setOffsetPx(0, true);
      window.setTimeout(() => {
        setDisplayIndex(activeIndex);
        setAnimating(false);
        setOffsetPx(0, false);
      }, SLIDE_MS);
    });
  }, [activeIndex, animating, setOffsetPx, width]);

  const baseTranslate = -displayIndex * width;
  const translateX = baseTranslate + dragPx;

  const visibleIndices = new Set<number>([displayIndex]);
  if (dragPx < 0 && displayIndex < tabCount - 1) visibleIndices.add(displayIndex + 1);
  if (dragPx > 0 && displayIndex > 0) visibleIndices.add(displayIndex - 1);
  if (animating && activeIndex !== displayIndex) visibleIndices.add(activeIndex);

  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    if (disabled || animating || width <= 0) return;
    if (event.touches.length !== 1) return;
    const touch = event.touches[0];
    if (
      shouldIgnoreTabSwipeStart(touch.target, {
        overlayBlocking: false,
      })
    ) {
      return;
    }
    axisRef.current = "pending";
    touchRef.current = {
      id: touch.identifier,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: performance.now(),
      lastX: touch.clientX,
      target: touch.target,
    };
    setTransition("none");
  };

  const onTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    const track = touchRef.current;
    if (!track || disabled || animating) return;
    const touch = Array.from(event.touches).find((t) => t.identifier === track.id);
    if (!touch) return;
    const dx = touch.clientX - track.startX;
    const dy = touch.clientY - track.startY;
    const axis = evaluateAxisLock(dx, dy);
    if (axis === "pending") return;
    if (axis === "vertical") {
      touchRef.current = null;
      axisRef.current = null;
      setDragPx(0);
      return;
    }
    axisRef.current = "horizontal";
    const direction: -1 | 1 = dx < 0 ? -1 : 1;
    if (horizontalScrollerBlocksSwipe(track.target, direction)) {
      touchRef.current = null;
      axisRef.current = null;
      setDragPx(0);
      return;
    }
    event.preventDefault();
    const banded = applyRubberBand(dx, displayIndex, tabCount);
    setDragPx(banded);
    track.lastX = touch.clientX;
  };

  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const track = touchRef.current;
    if (!track || axisRef.current !== "horizontal") {
      touchRef.current = null;
      axisRef.current = null;
      return;
    }
    const touch = Array.from(event.changedTouches).find((t) => t.identifier === track.id);
    touchRef.current = null;
    axisRef.current = null;
    if (!touch || width <= 0) {
      setOffsetPx(0, true);
      return;
    }
    const dx = touch.clientX - track.startX;
    const dt = Math.max(1, performance.now() - track.startTime);
    const velocity = dx / dt;
    const commit = shouldCommitSwipe({
      dx,
      containerWidth: width,
      velocityPxPerMs: velocity,
    });
    const next = commit ? swipeTargetIndex(displayIndex, dx, tabCount) : null;
    if (next == null || next === displayIndex) {
      setOffsetPx(0, true);
      window.setTimeout(() => setTransition("none"), SLIDE_MS);
      return;
    }
    const targetDrag = (displayIndex - next) * width;
    setOffsetPx(targetDrag, !reducedMotionRef.current);
    window.setTimeout(() => {
      setDisplayIndex(next);
      prevActiveRef.current = next;
      setDragPx(0);
      setTransition("none");
      onIndexCommit(next);
    }, reducedMotionRef.current ? 0 : SLIDE_MS);
  };

  const onTouchCancel = () => {
    touchRef.current = null;
    axisRef.current = null;
    setOffsetPx(0, true);
  };

  return (
    <div
      ref={stageRef}
      className={`relative w-full overflow-x-clip touch-pan-y ${className ?? ""}`}
      style={{ overflowX: "clip" }}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchCancel}
    >
      <div
        className="flex will-change-transform"
        style={{
          width: width > 0 ? width * tabCount : "100%",
          transform: width > 0 ? `translate3d(${translateX}px, 0, 0)` : undefined,
          transition: transition === "none" ? undefined : transition,
        }}
      >
        {Array.from({ length: tabCount }, (_, index) => (
          <div
            key={index}
            className="shrink-0"
            style={{ width: width > 0 ? width : "100%" }}
            aria-hidden={index !== activeIndex}
          >
            {visibleIndices.has(index) ? renderPanel(index, index === activeIndex) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from "vitest";
import {
  applyRubberBand,
  evaluateAxisLock,
  primaryTabIndex,
  shouldCommitSwipe,
  swipeTargetIndex,
  tabSlideDirection,
  TAB_SWIPE_COMMIT_RATIO,
} from "@/lib/tabSwipe/physics";
import {
  horizontalScrollerBlocksSwipe,
  shouldIgnoreTabSwipeMove,
  shouldIgnoreTabSwipeStart,
  touchStartsInBlockedControl,
  touchStartsInNoTabSwipeZone,
} from "@/lib/tabSwipe/guards";

describe("tabSwipe physics", () => {
  it("axis lock favors vertical when |dy| >= |dx| within threshold", () => {
    expect(evaluateAxisLock(2, 8)).toBe("vertical");
    expect(evaluateAxisLock(8, 2)).toBe("horizontal");
    expect(evaluateAxisLock(5, 6)).toBe("vertical");
    expect(evaluateAxisLock(3, 3)).toBe("pending");
  });

  it("commits past distance threshold", () => {
    expect(
      shouldCommitSwipe({ dx: -90, containerWidth: 390, velocityPxPerMs: 0 }),
    ).toBe(true);
    expect(
      shouldCommitSwipe({ dx: -10, containerWidth: 390, velocityPxPerMs: 0 }),
    ).toBe(false);
    expect(TAB_SWIPE_COMMIT_RATIO).toBeCloseTo(0.22);
  });

  it("commits on fast flick", () => {
    expect(
      shouldCommitSwipe({
        dx: -40,
        containerWidth: 390,
        velocityPxPerMs: -0.5,
      }),
    ).toBe(true);
    expect(
      shouldCommitSwipe({
        dx: -20,
        containerWidth: 390,
        velocityPxPerMs: -0.5,
      }),
    ).toBe(false);
  });

  it("rubber-bands at first and last tab", () => {
    expect(applyRubberBand(100, 0, 5)).toBeCloseTo(28);
    expect(applyRubberBand(-100, 4, 5)).toBeCloseTo(-28);
    expect(applyRubberBand(100, 2, 5)).toBe(100);
  });

  it("resolves swipe target index", () => {
    expect(swipeTargetIndex(1, -80, 5)).toBe(2);
    expect(swipeTargetIndex(1, 80, 5)).toBe(0);
    expect(swipeTargetIndex(0, 80, 5)).toBe(null);
    expect(swipeTargetIndex(4, -80, 5)).toBe(null);
  });

  it("tab slide direction follows index order", () => {
    expect(tabSlideDirection(0, 2)).toBe(1);
    expect(tabSlideDirection(3, 1)).toBe(-1);
    expect(primaryTabIndex("plan")).toBe(1);
  });
});

describe("tabSwipe guards", () => {
  it("respects data-no-tab-swipe", () => {
    const el = document.createElement("div");
    el.setAttribute("data-no-tab-swipe", "");
    const child = document.createElement("span");
    el.appendChild(child);
    expect(touchStartsInNoTabSwipeZone(child)).toBe(true);
  });

  it("blocks canvas and inputs", () => {
    const canvas = document.createElement("canvas");
    expect(touchStartsInBlockedControl(canvas)).toBe(true);
    const input = document.createElement("input");
    expect(touchStartsInBlockedControl(input)).toBe(true);
  });

  it("blocks when overlay flag set", () => {
    expect(shouldIgnoreTabSwipeStart(document.body, { overlayBlocking: true })).toBe(true);
    expect(shouldIgnoreTabSwipeMove(document.body, -40, { overlayBlocking: true })).toBe(true);
  });

  it("horizontal scroller blocks when scrollable in drag direction", () => {
    const scroller = document.createElement("div");
    Object.defineProperty(scroller, "scrollWidth", { value: 400, configurable: true });
    Object.defineProperty(scroller, "clientWidth", { value: 200, configurable: true });
    Object.defineProperty(scroller, "scrollLeft", { value: 50, configurable: true });
    const inner = document.createElement("span");
    scroller.appendChild(inner);
    const spy = vi.spyOn(window, "getComputedStyle").mockReturnValue({
      overflowX: "auto",
    } as CSSStyleDeclaration);
    expect(horizontalScrollerBlocksSwipe(inner, 1)).toBe(true);
    spy.mockRestore();
  });
});
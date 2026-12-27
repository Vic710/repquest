export const TAB_SWIPE_AXIS_LOCK_PX = 10;
export const TAB_SWIPE_COMMIT_RATIO = 0.22;
export const TAB_SWIPE_FLICK_VELOCITY = 0.45;
export const TAB_SWIPE_FLICK_MIN_DX = 30;
export const TAB_SWIPE_RUBBER_DAMPING = 0.28;

export const PRIMARY_TAB_ORDER = [
  "dashboard",
  "plan",
  "form",
  "tree",
  "progress",
] as const;

export type OrderedPrimaryTab = (typeof PRIMARY_TAB_ORDER)[number];

export function primaryTabIndex(tab: OrderedPrimaryTab): number {
  return PRIMARY_TAB_ORDER.indexOf(tab);
}

/** +1 = forward (incoming from right), -1 = backward (from left). */
export function tabSlideDirection(fromIndex: number, toIndex: number): 1 | -1 {
  return toIndex > fromIndex ? 1 : -1;
}

/**
 * After ~10px total movement, lock axis; vertical wins ties (|dy| >= |dx|).
 */
export function evaluateAxisLock(
  dx: number,
  dy: number,
  threshold = TAB_SWIPE_AXIS_LOCK_PX,
): "horizontal" | "vertical" | "pending" {
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);
  if (adx + ady < threshold) return "pending";
  if (ady >= adx) return "vertical";
  return "horizontal";
}

export function applyRubberBand(
  dx: number,
  activeIndex: number,
  tabCount: number,
  damping = TAB_SWIPE_RUBBER_DAMPING,
): number {
  const atMin = activeIndex <= 0;
  const atMax = activeIndex >= tabCount - 1;
  if (atMin && dx > 0) return dx * damping;
  if (atMax && dx < 0) return dx * damping;
  return dx;
}

export function shouldCommitSwipe(params: {
  dx: number;
  containerWidth: number;
  velocityPxPerMs: number;
  commitRatio?: number;
  flickVelocity?: number;
  flickMinDx?: number;
}): boolean {
  const {
    dx,
    containerWidth,
    velocityPxPerMs,
    commitRatio = TAB_SWIPE_COMMIT_RATIO,
    flickVelocity = TAB_SWIPE_FLICK_VELOCITY,
    flickMinDx = TAB_SWIPE_FLICK_MIN_DX,
  } = params;
  const width = Math.max(1, containerWidth);
  if (Math.abs(dx) >= width * commitRatio) return true;
  if (Math.abs(dx) >= flickMinDx && Math.abs(velocityPxPerMs) >= flickVelocity) return true;
  return false;
}

export function swipeTargetIndex(
  activeIndex: number,
  dx: number,
  tabCount: number,
): number | null {
  if (dx < 0 && activeIndex < tabCount - 1) return activeIndex + 1;
  if (dx > 0 && activeIndex > 0) return activeIndex - 1;
  return null;
}
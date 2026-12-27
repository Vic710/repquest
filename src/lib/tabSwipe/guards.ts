export const TAB_SWIPE_BLOCKED_TAGS = new Set([
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "CANVAS",
]);

export function touchStartsInNoTabSwipeZone(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest("[data-no-tab-swipe]"));
}

export function touchStartsInBlockedControl(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  const el = target.closest("input,textarea,select,canvas,[contenteditable='true'],[role='slider']");
  return Boolean(el);
}

export function elementAllowsHorizontalOverflowScroll(el: Element): boolean {
  if (typeof window === "undefined") return false;
  const style = window.getComputedStyle(el);
  const ox = style.overflowX;
  return ox === "auto" || ox === "scroll";
}

/**
 * Block tab swipe when a horizontal scroller can still move in the swipe direction.
 * direction: -1 = finger moving left (dx negative, next tab); +1 = finger right (prev tab).
 */
export function horizontalScrollerBlocksSwipe(
  target: EventTarget | null,
  direction: -1 | 1,
): boolean {
  if (!(target instanceof Element) || typeof window === "undefined") return false;
  let el: Element | null = target;
  while (el) {
    if (el instanceof HTMLElement && elementAllowsHorizontalOverflowScroll(el)) {
      const { scrollWidth, clientWidth, scrollLeft } = el;
      if (scrollWidth > clientWidth + 2) {
        const maxScroll = scrollWidth - clientWidth;
        if (direction === 1 && scrollLeft > 0) return true;
        if (direction === -1 && scrollLeft < maxScroll - 1) return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export function shouldIgnoreTabSwipeStart(
  target: EventTarget | null,
  options: { overlayBlocking?: boolean },
): boolean {
  if (options.overlayBlocking) return true;
  if (touchStartsInNoTabSwipeZone(target)) return true;
  if (touchStartsInBlockedControl(target)) return true;
  return false;
}

export function shouldIgnoreTabSwipeMove(
  target: EventTarget | null,
  dx: number,
  options: { overlayBlocking?: boolean },
): boolean {
  if (options.overlayBlocking) return true;
  const direction: -1 | 1 = dx < 0 ? -1 : 1;
  if (horizontalScrollerBlocksSwipe(target, direction)) return true;
  return false;
}
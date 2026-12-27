"use client";

import type { FormMovementId } from "@/lib/pose";

export type AppView = "dashboard" | "form" | "tutorial" | "tree" | "plan" | "progress";

const TAB_QUERY_PARAM = "tab";

/** URL `?tab=` tokens (dashboard uses a clean `/` with no tab param). */
const APP_VIEW_TAB_PARAM: Record<AppView, string | null> = {
  dashboard: null,
  tree: "skills",
  form: "form",
  tutorial: "tutorial",
  plan: "plan",
  progress: "progress",
};

export function appViewFromTabQuery(tab: string | null | undefined): AppView | null {
  if (!tab) return null;
  const normalized = tab.trim().toLowerCase();
  switch (normalized) {
    case "home":
    case "dashboard":
      return "dashboard";
    case "skills":
    case "tree":
      return "tree";
    case "form":
      return "form";
    case "tutorial":
      return "tutorial";
    case "plan":
      return "plan";
    case "progress":
      return "progress";
    default:
      return null;
  }
}

export function tabQueryForAppView(view: AppView): string | null {
  return APP_VIEW_TAB_PARAM[view];
}

export function buildPathWithTabQuery(view: AppView, baseHref?: string): string {
  if (!isBrowser()) {
    const token = tabQueryForAppView(view);
    return token ? `/?${TAB_QUERY_PARAM}=${encodeURIComponent(token)}` : "/";
  }
  const url = new URL(baseHref ?? window.location.href);
  const token = tabQueryForAppView(view);
  if (!token) {
    url.searchParams.delete(TAB_QUERY_PARAM);
  } else {
    url.searchParams.set(TAB_QUERY_PARAM, token);
  }
  return `${url.pathname}${url.search}${url.hash}`;
}

export interface RqHistoryState {
  rqSeq: number;
  rqTab: AppView;
  rqSkillsMode?: "web" | "list";
  rqSkillsWebNode?: string;
  rqSkillNode?: string;
  rqSkillsListActions?: string | null;
  rqFormPanel?: "live" | "verify";
  rqFormMovement?: FormMovementId | null;
  rqPlanDay?: number;
  rqPlanCustomize?: boolean;
  rqOverlayId?: string;
}

type OverlayEntry = {
  id: string;
  onClose: () => void;
};

type AppHistoryListener = (state: RqHistoryState | null, reason: "pop" | "push" | "replace") => void;

const DEFAULT_SCREEN: RqHistoryState = {
  rqSeq: 0,
  rqTab: "dashboard",
  rqSkillsMode: "web",
  rqSkillsWebNode: "pullup",
  rqSkillNode: "pullup",
  rqSkillsListActions: null,
};

let seq = 0;
let listenersInstalled = false;
let ignoringPopCount = 0;
let lastCommitted: RqHistoryState = DEFAULT_SCREEN;
let lastPopStateStopped = false;

const overlayStack: OverlayEntry[] = [];
const overlayClosedByPop = new Set<string>();
const appListeners = new Set<AppHistoryListener>();

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.history !== "undefined";
}

/** Keep Next.js App Router markers so client navigations do not full-reload on back. */
export function mergeNextHistoryState(rqPartial: Record<string, unknown>): Record<string, unknown> {
  const current =
    isBrowser() && window.history.state && typeof window.history.state === "object"
      ? (window.history.state as Record<string, unknown>)
      : {};
  return {
    ...current,
    __NA: true,
    ...rqPartial,
  };
}

function writeHistoryState(
  method: "push" | "replace",
  rqState: RqHistoryState & Record<string, unknown>,
): void {
  const merged = mergeNextHistoryState(rqState);
  const url = buildPathWithTabQuery(rqState.rqTab as AppView);
  lastWrittenHistoryUrl = url;
  if (method === "push") {
    window.history.pushState(merged, "", url);
  } else {
    window.history.replaceState(merged, "", url);
  }
}

let lastWrittenHistoryUrl: string | null = null;

export function getLastHistoryUrlForTests(): string | null {
  return lastWrittenHistoryUrl;
}

function readPayload(raw: unknown): RqHistoryState | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Partial<RqHistoryState>;
  if (typeof record.rqTab !== "string") return null;
  return {
    ...DEFAULT_SCREEN,
    ...record,
    rqTab: record.rqTab as AppView,
  };
}

function readCurrentPayload(): RqHistoryState {
  if (!isBrowser()) return lastCommitted;
  return readPayload(window.history.state) ?? lastCommitted;
}

function snapshotKey(state: RqHistoryState): string {
  const { rqOverlayId: _overlay, rqSeq: _seq, ...screen } = state;
  return JSON.stringify(screen);
}

function notifyApp(state: RqHistoryState | null, reason: "pop" | "push" | "replace") {
  for (const listener of appListeners) {
    listener(state, reason);
  }
}

function popOverlayFromStack(byPopstate: boolean): boolean {
  const entry = overlayStack.pop();
  if (!entry) return false;
  if (byPopstate) {
    overlayClosedByPop.add(entry.id);
  }
  try {
    entry.onClose();
  } catch {
    // Caller may throw if unmounted — still treat as closed.
  }
  return true;
}

function stopPopStateIfHandled(event: PopStateEvent): void {
  event.stopImmediatePropagation();
  lastPopStateStopped = true;
}

function onPopState(event: PopStateEvent) {
  if (!isBrowser()) return;
  lastPopStateStopped = false;

  if (ignoringPopCount > 0) {
    ignoringPopCount -= 1;
    const payload = readPayload(event.state) ?? readCurrentPayload();
    lastCommitted = payload;
    notifyApp(payload, "pop");
    stopPopStateIfHandled(event);
    return;
  }

  const payload = readPayload(event.state);
  const hadOverlay = overlayStack.length > 0;

  if (hadOverlay) {
    popOverlayFromStack(true);
    const after = payload ?? readCurrentPayload();
    lastCommitted = after;
    notifyApp(after, "pop");
    stopPopStateIfHandled(event);
    return;
  }

  if (payload) {
    lastCommitted = payload;
    notifyApp(payload, "pop");
    stopPopStateIfHandled(event);
  }
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape" || overlayStack.length === 0) return;
  const target = event.target as HTMLElement | null;
  const tag = target?.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
    return;
  }
  event.preventDefault();
  const top = overlayStack[overlayStack.length - 1];
  if (!top) return;
  closeOverlayById(top.id);
}

export function ensureRqBackNavListeners(): void {
  if (!isBrowser() || listenersInstalled) return;
  window.addEventListener("popstate", onPopState, true);
  window.addEventListener("keydown", onKeyDown);
  listenersInstalled = true;
}

export function seedAppHistory(initial?: Partial<RqHistoryState>): void {
  if (!isBrowser()) return;
  ensureRqBackNavListeners();
  const next: RqHistoryState = {
    ...DEFAULT_SCREEN,
    ...readCurrentPayload(),
    ...initial,
    rqSeq: ++seq,
  };
  writeHistoryState("replace", next as RqHistoryState & Record<string, unknown>);
  lastCommitted = next;
  notifyApp(next, "replace");
}

export function subscribeAppHistory(listener: AppHistoryListener): () => void {
  ensureRqBackNavListeners();
  appListeners.add(listener);
  return () => {
    appListeners.delete(listener);
  };
}

export function commitAppScreen(
  patch: Partial<RqHistoryState>,
  options?: { replace?: boolean },
): RqHistoryState {
  if (!isBrowser()) {
    lastCommitted = { ...lastCommitted, ...patch, rqSeq: lastCommitted.rqSeq + 1 };
    return lastCommitted;
  }
  ensureRqBackNavListeners();

  const base = readCurrentPayload();
  const next: RqHistoryState = {
    ...base,
    ...patch,
    rqSeq: ++seq,
  };
  delete next.rqOverlayId;

  if (snapshotKey(next) === snapshotKey(base) && !options?.replace) {
    return base;
  }

  if (options?.replace) {
    writeHistoryState("replace", next as RqHistoryState & Record<string, unknown>);
    lastCommitted = next;
    notifyApp(next, "replace");
    return next;
  }

  writeHistoryState("push", next as RqHistoryState & Record<string, unknown>);
  lastCommitted = next;
  notifyApp(next, "push");
  return next;
}

export function navigateAppTab(nextTab: AppView): void {
  const current = readCurrentPayload();
  if (current.rqTab === nextTab) return;
  commitAppScreen({ rqTab: nextTab });
}

export function registerOverlayOpen(id: string, onClose: () => void): void {
  if (!isBrowser()) return;
  ensureRqBackNavListeners();

  const existing = overlayStack.findIndex((entry) => entry.id === id);
  if (existing >= 0) {
    overlayStack.splice(existing, 1);
  }

  const base = readCurrentPayload();
  const state: RqHistoryState = {
    ...base,
    rqSeq: ++seq,
    rqOverlayId: id,
  };
  writeHistoryState("push", state as RqHistoryState & Record<string, unknown>);
  lastCommitted = state;
  overlayStack.push({ id, onClose });
}

export function registerOverlayClose(id: string): void {
  if (!isBrowser()) return;

  if (overlayClosedByPop.has(id)) {
    overlayClosedByPop.delete(id);
    const idx = overlayStack.findIndex((entry) => entry.id === id);
    if (idx >= 0) overlayStack.splice(idx, 1);
    return;
  }

  const idx = overlayStack.findIndex((entry) => entry.id === id);
  if (idx < 0) return;
  overlayStack.splice(idx, 1);

  const state = window.history.state as RqHistoryState | null;
  if (state?.rqOverlayId === id) {
    ignoringPopCount += 1;
    window.history.back();
  }
}

export function closeOverlayById(id: string): void {
  const entry = overlayStack.find((item) => item.id === id);
  if (!entry) return;
  try {
    entry.onClose();
  } catch {
    // ignore
  }
}

export function getOverlayStackDepthForTests(): number {
  return overlayStack.length;
}

export function getLastPopStateStoppedForTests(): boolean {
  return lastPopStateStopped;
}

export function resetRqBackNavForTests(): void {
  overlayStack.length = 0;
  overlayClosedByPop.clear();
  ignoringPopCount = 0;
  seq = 0;
  lastCommitted = { ...DEFAULT_SCREEN };
  lastPopStateStopped = false;
  lastWrittenHistoryUrl = null;
  appListeners.clear();
  if (isBrowser() && listenersInstalled) {
    window.removeEventListener("popstate", onPopState, true);
    window.removeEventListener("keydown", onKeyDown);
    listenersInstalled = false;
  }
}

export function simulatePopStateForTests(state: unknown): void {
  const event = new Event("popstate") as PopStateEvent & {
    stopImmediatePropagation: () => void;
  };
  Object.defineProperty(event, "state", { value: state });
  event.stopImmediatePropagation = () => {
    lastPopStateStopped = true;
  };
  onPopState(event);
}

export function getIgnoringPopCountForTests(): number {
  return ignoringPopCount;
}
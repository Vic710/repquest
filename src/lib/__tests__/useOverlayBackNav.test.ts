// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  commitAppScreen,
  getIgnoringPopCountForTests,
  getLastPopStateStoppedForTests,
  getOverlayStackDepthForTests,
  getLastHistoryUrlForTests,
  navigateAppTab,
  registerOverlayClose,
  registerOverlayOpen,
  resetRqBackNavForTests,
  seedAppHistory,
  simulatePopStateForTests,
  subscribeAppHistory,
} from "@/lib/rqBackNav";

describe("useOverlayBackNav / rqBackNav overlays", () => {
  let historyState: unknown;
  let historyLength = 1;

  beforeEach(() => {
    resetRqBackNavForTests();
    historyState = { rqTab: "dashboard", rqSeq: 0 };
    historyLength = 1;
    vi.stubGlobal("history", {
      get state() {
        return historyState;
      },
      set state(value: unknown) {
        historyState = value;
      },
      pushState: vi.fn((state: unknown) => {
        historyState = state;
        historyLength += 1;
      }),
      replaceState: vi.fn((state: unknown) => {
        historyState = state;
      }),
      back: vi.fn(() => {
        historyLength = Math.max(1, historyLength - 1);
      }),
    });
    seedAppHistory({ rqTab: "dashboard" });
  });

  afterEach(() => {
    resetRqBackNavForTests();
    vi.unstubAllGlobals();
  });

  it("pushes history when an overlay opens", () => {
    const onClose = vi.fn();
    registerOverlayOpen("tutorial-video", onClose);
    expect(history.pushState).toHaveBeenCalled();
    expect(getOverlayStackDepthForTests()).toBe(1);
    expect((historyState as { rqOverlayId?: string }).rqOverlayId).toBe("tutorial-video");
  });

  it("popstate closes the top overlay without leaving the app", () => {
    const onClose = vi.fn();
    registerOverlayOpen("layer-a", onClose);
    const under = { rqTab: "tree", rqSeq: 1 };
    simulatePopStateForTests(under);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(getOverlayStackDepthForTests()).toBe(0);
    expect(getLastPopStateStoppedForTests()).toBe(true);
  });

  it("nested overlays close in LIFO order", () => {
    const closeA = vi.fn();
    const closeB = vi.fn();
    registerOverlayOpen("layer-a", closeA);
    registerOverlayOpen("layer-b", closeB);
    expect(getOverlayStackDepthForTests()).toBe(2);

    simulatePopStateForTests({ rqTab: "tree", rqSeq: 2 });
    expect(closeB).toHaveBeenCalledTimes(1);
    expect(closeA).not.toHaveBeenCalled();
    expect(getOverlayStackDepthForTests()).toBe(1);

    simulatePopStateForTests({ rqTab: "tree", rqSeq: 1 });
    expect(closeA).toHaveBeenCalledTimes(1);
    expect(getOverlayStackDepthForTests()).toBe(0);
  });

  it("programmatic close backs history without double onClose", () => {
    const onClose = vi.fn();
    registerOverlayOpen("layer-a", onClose);
    historyState = { rqTab: "tree", rqSeq: 1, rqOverlayId: "layer-a" };
    registerOverlayClose("layer-a");
    expect(history.back).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(getIgnoringPopCountForTests()).toBe(1);
    simulatePopStateForTests({ rqTab: "tree", rqSeq: 1 });
    expect(getIgnoringPopCountForTests()).toBe(0);
    expect(onClose).not.toHaveBeenCalled();
    expect(getOverlayStackDepthForTests()).toBe(0);
  });

  it("Escape path is handled by global listener when overlay registered", () => {
    const onClose = vi.fn();
    registerOverlayOpen("layer-a", onClose);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("rqBackNav screen stack", () => {
  beforeEach(() => {
    resetRqBackNavForTests();
    vi.stubGlobal("history", {
      state: { rqTab: "dashboard", rqSeq: 0 },
      pushState: vi.fn((state: unknown) => {
        (history as { state: unknown }).state = state;
      }),
      replaceState: vi.fn((state: unknown) => {
        (history as { state: unknown }).state = state;
      }),
      back: vi.fn(),
    });
    seedAppHistory();
  });

  afterEach(() => {
    resetRqBackNavForTests();
    vi.unstubAllGlobals();
  });

  it("does not push duplicate history when tab unchanged", () => {
    commitAppScreen({ rqTab: "dashboard" });
    commitAppScreen({ rqTab: "dashboard" });
    expect(history.pushState).not.toHaveBeenCalled();
  });

  it("pushes when switching main tabs", () => {
    commitAppScreen({ rqTab: "tree" });
    commitAppScreen({ rqTab: "form" });
    expect(history.pushState).toHaveBeenCalledTimes(2);
    commitAppScreen({ rqTab: "progress" });
    expect(history.pushState).toHaveBeenCalledTimes(3);
  });

  it("first tab navigation after seed pushes so dashboard stays in the stack", () => {
    resetRqBackNavForTests();
    vi.stubGlobal("history", {
      state: { rqTab: "dashboard", rqSeq: 0 },
      pushState: vi.fn((state: unknown) => {
        (history as { state: unknown }).state = state;
      }),
      replaceState: vi.fn((state: unknown) => {
        (history as { state: unknown }).state = state;
      }),
      back: vi.fn(),
    });

    const pops: Array<string | undefined> = [];
    seedAppHistory({ rqTab: "dashboard" });
    const unsubscribe = subscribeAppHistory((state) => {
      pops.push(state?.rqTab);
    });

    navigateAppTab("tree");
    expect(history.replaceState).toHaveBeenCalledTimes(1);
    expect(history.pushState).toHaveBeenCalledTimes(1);
    expect(((history as { state: unknown }).state as { rqTab?: string }).rqTab).toBe("tree");

    simulatePopStateForTests({ rqTab: "dashboard", rqSeq: 1 });
    expect(pops[pops.length - 1]).toBe("dashboard");
    unsubscribe();
  });

  it("preserves Next.js App Router __NA on push and replace", () => {
    (history as { state: unknown }).state = {
      __PRIVATE_NEXTJS_INTERNALS_TREE: ["layout"],
      rqTab: "dashboard",
      rqSeq: 0,
    };
    commitAppScreen({ rqTab: "tree" });
    const state = (history as { state: unknown }).state as {
      __NA?: boolean;
      __PRIVATE_NEXTJS_INTERNALS_TREE?: string[];
      rqTab?: string;
    };
    expect(state.__NA).toBe(true);
    expect(state.__PRIVATE_NEXTJS_INTERNALS_TREE).toEqual(["layout"]);
    expect(state.rqTab).toBe("tree");
  });

  it("stops popstate propagation when restoring an rq screen", () => {
    commitAppScreen({ rqTab: "tree" });
    simulatePopStateForTests({ rqTab: "dashboard", rqSeq: 0 });
    expect(getLastPopStateStoppedForTests()).toBe(true);
  });

  it("syncs ?tab= query on history writes without breaking stack navigation", () => {
    resetRqBackNavForTests();
    const locationStub = new URL("http://localhost/?other=1");
    vi.stubGlobal("location", locationStub);
    vi.stubGlobal("history", {
      state: { rqTab: "dashboard", rqSeq: 0 },
      pushState: vi.fn((state: unknown, _title: string, url?: string) => {
        (history as { state: unknown }).state = state;
        if (typeof url === "string") {
          locationStub.href = `http://localhost${url.startsWith("/") ? url : `/${url}`}`;
        }
      }),
      replaceState: vi.fn((state: unknown, _title: string, url?: string) => {
        (history as { state: unknown }).state = state;
        if (typeof url === "string") {
          locationStub.href = `http://localhost${url.startsWith("/") ? url : `/${url}`}`;
        }
      }),
      back: vi.fn(),
    });

    seedAppHistory({ rqTab: "dashboard" });
    expect(getLastHistoryUrlForTests()).toBe("/?other=1");

    navigateAppTab("tree");
    expect(history.pushState).toHaveBeenCalled();
    expect(getLastHistoryUrlForTests()).toContain("tab=skills");
    expect(getLastHistoryUrlForTests()).toContain("other=1");

    navigateAppTab("dashboard");
    expect(getLastHistoryUrlForTests()).toBe("/?other=1");
  });
});
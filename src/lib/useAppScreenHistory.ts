"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  commitAppScreen,
  seedAppHistory,
  subscribeAppHistory,
  type AppView,
  type RqHistoryState,
} from "@/lib/rqBackNav";

export function useSeedAppHistory(initial?: Partial<RqHistoryState>): void {
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current) return;
    seeded.current = true;
    seedAppHistory(initial);
  }, [initial]);
}

export function useAppScreenHistoryRestore(
  onRestore: (state: RqHistoryState, reason: "pop" | "push" | "replace") => void,
): void {
  const handlerRef = useRef(onRestore);
  handlerRef.current = onRestore;

  useEffect(() => {
    return subscribeAppHistory((state, reason) => {
      if (!state) return;
      handlerRef.current(state, reason);
    });
  }, []);
}

export function useCommitAppScreen() {
  return useCallback((patch: Partial<RqHistoryState>, options?: { replace?: boolean }) => {
    commitAppScreen(patch, options);
  }, []);
}

export function useNavigateAppTab(currentTab: AppView) {
  const commit = useCommitAppScreen();
  return useCallback(
    (nextTab: AppView) => {
      if (nextTab === currentTab) return;
      commit({ rqTab: nextTab });
    },
    [commit, currentTab],
  );
}
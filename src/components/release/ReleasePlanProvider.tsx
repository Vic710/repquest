"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { GeneratedPlan } from "@/lib/planGeneration";

interface ReleasePlanState {
  status: "off" | "loading" | "ready" | "error";
  plan: GeneratedPlan | null;
  retry: () => void;
}

const ReleasePlanContext = createContext<ReleasePlanState>({ status: "off", plan: null, retry: () => undefined });

export function useReleasePlan(): ReleasePlanState {
  return useContext(ReleasePlanContext);
}

/** Only mounted for a signed-in, paid athlete behind the release gate. */
export function ReleasePlanProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Pick<ReleasePlanState, "status" | "plan">>({ status: "loading", plan: null });

  const load = useCallback(async (isCancelled: () => boolean = () => false) => {
    try {
      const response = await fetch("/api/release/plan", { cache: "no-store" });
      if (response.status === 404) {
        if (!isCancelled()) setState({ status: "off", plan: null });
        return;
      }
      if (!response.ok) throw new Error("Could not load plan");
      const data = (await response.json()) as { premium?: boolean; plan?: GeneratedPlan };
      if (isCancelled()) return;
      if (data.premium && data.plan?.days?.length) setState({ status: "ready", plan: data.plan });
      else setState({ status: "off", plan: null });
    } catch {
      if (!isCancelled()) setState({ status: "error", plan: null });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => void load(() => cancelled));
    return () => {
      cancelled = true;
    };
  }, [load]);

  const retry = useCallback(() => {
    setState({ status: "loading", plan: null });
    void load();
  }, [load]);

  return <ReleasePlanContext.Provider value={{ ...state, retry }}>{children}</ReleasePlanContext.Provider>;
}

export function ReleasePlanStatus() {
  const { status, retry } = useReleasePlan();
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#191918] p-5" aria-live="polite">
      {status === "error" ? (
        <>
          <p className="text-sm text-[#f5f4f0]">Your plan could not be loaded.</p>
          <button type="button" onClick={retry} className="mt-3 min-h-[44px] rounded-xl border border-white/15 px-4 text-sm font-semibold text-[#f5f4f0]">
            Try again
          </button>
        </>
      ) : (
        <p className="text-sm text-[#9b9993]">Loading your plan…</p>
      )}
    </section>
  );
}

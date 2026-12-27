import { fetchCachedJson } from "@/lib/clientFetchCache";

let scheduled = false;

export function resetTabWarmupForTests(): void {
  scheduled = false;
}

export function scheduleTabWarmup(): void {
  if (typeof window === "undefined" || scheduled) return;
  scheduled = true;

  const warm = () => {
    void import("@/components/GuidedWorkoutMode");
    void import("@/components/ProgramsLibrary");
    void import("@/components/Dashboard");
    void import("@/components/SkillWebView");
    void fetchCachedJson("/api/state");
    void fetchCachedJson("/api/leaderboard");
  };

  const start = () => window.setTimeout(warm, 150);
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => start(), { timeout: 2_500 });
  } else {
    start();
  }
}
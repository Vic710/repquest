"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppTopBar } from "@/components/AppTopBar";
import { OnboardingFlow } from "@/components/OnboardingFlow";
import { sampleWorkoutPlanDay } from "@/lib/homePreOnboarding";
import type { OnboardingPrimaryFocus } from "@/lib/onboardingFlow";
import { CelebrationToast } from "@/components/CelebrationToast";
import { fetchAthleteStateOnce, seedAthleteStateCache } from "@/components/fetchAthleteState";
import { fetchCachedJson } from "@/lib/clientFetchCache";
import { scheduleTabWarmup } from "@/lib/tabPreload";
import {
  CalendarIcon,
  GitBranchIcon,
  HomeIcon,
  TargetIcon,
  UserIcon,
} from "@/components/Icons";
import type { PausedWorkoutBundle } from "@/components/LiveWorkoutSession";
import {
  clearPausedWorkout,
  hydratePausedWorkoutBundle,
} from "@/lib/workoutPersistence";
import {
  sessionFromBuilderPlan,
  sessionFromPlanDay,
  type ActiveWorkoutSession,
} from "@/lib/activeWorkout";
import type { GuidedSetLog } from "@/components/GuidedWorkoutMode";
import { UndoToast, type UndoToastState } from "@/components/UndoToast";
import type { BossFightLaunch } from "@/components/BossFight";
import { WarmupCollapsibleCard } from "@/components/WarmupCollapsibleCard";
import { WorkoutBuilderCard } from "@/components/WorkoutBuilderCard";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { isLanguageCode } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";
import type { FormMovementId } from "@/lib/pose";
import type { CelebrationKind } from "@/lib/habit";
import { isAthleteLevel, isResolutionGoal } from "@/lib/workoutPlans";
import { preferFormHubLive } from "@/lib/formHubPref";
import { InstaTabSwipeViewport } from "@/components/InstaTabSwipeViewport";
import { PRIMARY_TAB_ORDER, primaryTabIndex } from "@/lib/tabSwipe/physics";
import { commitAppScreen, type AppView } from "@/lib/rqBackNav";
import { useAppScreenHistoryRestore, useSeedAppHistory } from "@/lib/useAppScreenHistory";
import { useOverlayBackNav } from "@/lib/useOverlayBackNav";
import { buildRecoverySession } from "@/lib/recovery";
import {
  markCoachCallOffered,
  shouldOfferCoachCallChip,
} from "@/lib/incomingCoachCall";
import { playCricketBossCommentary, playCricketPrCommentary } from "@/lib/playCricketCommentary";
import type { CoachPersona } from "@/lib/userProfile";
import { ReleasePlanCard } from "@/components/release/ReleasePlanCard";
import { useReleasePlan } from "@/components/release/ReleasePlanProvider";

const BossFightLazy = dynamic(
  () => import("@/components/BossFight").then((mod) => ({ default: mod.BossFight })),
  { ssr: false },
);

const DashboardLazy = dynamic(
  () => import("@/components/Dashboard").then((mod) => ({ default: mod.Dashboard })),
  { ssr: false, loading: () => (
    <main className="mx-auto max-w-7xl px-4 py-8 text-sm text-[#9b9993]">Loading…</main>
  ) },
);

const GuidedWorkoutModeLazy = dynamic(
  () => import("@/components/GuidedWorkoutMode").then((mod) => ({ default: mod.GuidedWorkoutMode })),
  { ssr: false },
);

const ProgramsLibraryLazy = dynamic(
  () => import("@/components/ProgramsLibrary").then((mod) => ({ default: mod.ProgramsLibrary })),
  { ssr: false },
);

const LiveWorkoutSessionLazy = dynamic(
  () =>
    import("@/components/LiveWorkoutSession").then((mod) => ({ default: mod.LiveWorkoutSession })),
  { ssr: false },
);

const SarvamLabDrawerLazy = dynamic(
  () => import("@/components/SarvamLabDrawer").then((mod) => ({ default: mod.SarvamLabDrawer })),
  { ssr: false },
);

const AppWalkthroughLazy = dynamic(
  () => import("@/components/AppWalkthrough").then((mod) => ({ default: mod.AppWalkthrough })),
  { ssr: false },
);

const IncomingCoachCallLazy = dynamic(
  () => import("@/components/IncomingCoachCall").then((mod) => ({ default: mod.IncomingCoachCall })),
  { ssr: false },
);

const ExcuseDestroyerSheetLazy = dynamic(
  () =>
    import("@/components/ExcuseDestroyerSheet").then((mod) => ({
      default: mod.ExcuseDestroyerSheet,
    })),
  { ssr: false },
);

type PrimaryTab = "dashboard" | "plan" | "form" | "tree" | "progress";

const DESKTOP_NAV: { id: PrimaryTab; label: string }[] = [
  { id: "dashboard", label: "Home" },
  { id: "plan", label: "Plan" },
  { id: "form", label: "Form" },
  { id: "tree", label: "Skills" },
  { id: "progress", label: "Profile" },
];

function tabForNavHighlight(view: AppView): PrimaryTab {
  if (view === "tutorial") return "form";
  return view;
}

export function RepQuestApp() {
  useSeedAppHistory({ rqTab: "dashboard" });
  const releasePlan = useReleasePlan();
  const [view, setView] = useState<AppView>("dashboard");
  const [journey, setJourney] = useState<AthleteSnapshot | null>(null);
  const [undo, setUndo] = useState<UndoToastState | null>(null);
  const [celebrations, setCelebrations] = useState<CelebrationKind[]>([]);
  const [announce, setAnnounce] = useState("");
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [sarvamLabOpen, setSarvamLabOpen] = useState(false);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingInitialFocus, setOnboardingInitialFocus] =
    useState<OnboardingPrimaryFocus | null>(null);
  const pendingUndoRef = useRef<UndoToastState | null>(null);
  const [activeSession, setActiveSession] = useState<ActiveWorkoutSession | null>(null);
  const [pausedWorkout, setPausedWorkout] = useState<PausedWorkoutBundle | null>(null);
  const [resumedWorkout, setResumedWorkout] = useState<PausedWorkoutBundle["workout"] | undefined>(
    undefined,
  );
  const [formMovementPick, setFormMovementPick] = useState<FormMovementId | null>(null);
  const [bossFight, setBossFight] = useState<BossFightLaunch | null>(null);
  const devResetRef = useRef<(() => void) | null>(null);
  const restoringRef = useRef(false);
  const [mobileTabSwipe, setMobileTabSwipe] = useState(false);
  const [coachCallOpen, setCoachCallOpen] = useState(false);
  const [excuseDestroyerOpen, setExcuseDestroyerOpen] = useState(false);
  const [streakCoachChip, setStreakCoachChip] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setMobileTabSwipe(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useAppScreenHistoryRestore((state, reason) => {
    restoringRef.current = reason === "pop";
    setView(state.rqTab);
    restoringRef.current = false;
  });

  useOverlayBackNav(showShortcuts, () => setShowShortcuts(false), "keyboard-shortcuts");

  useEffect(() => {
    const bundle = hydratePausedWorkoutBundle();
    if (bundle) setPausedWorkout(bundle);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAthleteStateOnce()
      .then((data) => {
        if (!cancelled && data) {
          setJourney(data);
          scheduleTabWarmup();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const dismissUndo = useCallback(() => setUndo(null), []);
  const dismissCelebration = useCallback(() => {
    setCelebrations([]);
    if (pendingUndoRef.current) {
      setUndo(pendingUndoRef.current);
      pendingUndoRef.current = null;
    }
  }, []);

  const openCoachCallPreview = useCallback(() => {
    setCoachCallOpen(true);
  }, []);

  const openCoachCallFromStreakChip = useCallback(() => {
    markCoachCallOffered();
    setStreakCoachChip(false);
    setCoachCallOpen(true);
  }, []);

  const closeCoachCall = useCallback(() => {
    setCoachCallOpen(false);
  }, []);

  useEffect(() => {
    const setsToday =
      journey?.todaySets.reduce((sum, log) => sum + log.sets, 0) ?? 0;
    const streak = journey?.profile.currentStreak ?? 0;
    const onboardingCompleted = journey?.userProfile?.onboardingCompleted ?? false;
    setStreakCoachChip(
      shouldOfferCoachCallChip({
        onboardingCompleted,
        setsToday,
        streak,
      }),
    );
  }, [journey]);

  function notePersistedLog(payload: {
    log: {
      id: string;
      exerciseName: string;
      reps: number;
      holdSeconds: number | null;
      xpEarned: number;
    };
    celebrations?: string[];
    state: AthleteSnapshot;
  }) {
    setJourney(payload.state);
    seedAthleteStateCache(payload.state);
    const amount = payload.log.holdSeconds
      ? `${payload.log.holdSeconds}s ${payload.log.exerciseName}`
      : `${payload.log.reps} ${payload.log.exerciseName}`;
    const kinds = (payload.celebrations ?? []) as CelebrationKind[];
    const undoPayload: UndoToastState = {
      logId: payload.log.id,
      message: `Logged ${amount} (+${payload.log.xpEarned} XP)`,
    };
    if (kinds.includes("pr")) {
      const prLang = isLanguageCode(payload.state.profile.preferredLanguage ?? "")
        ? (payload.state.profile.preferredLanguage as LanguageCode)
        : payload.state.player.language;
      void playCricketPrCommentary({
        exerciseName: payload.log.exerciseName,
        reps: payload.log.reps,
        holdSeconds: payload.log.holdSeconds,
        languageCode: prLang,
      });
    }
    if (kinds.length > 0) {
      pendingUndoRef.current = undoPayload;
      setUndo(null);
      setCelebrations(kinds);
    } else {
      pendingUndoRef.current = null;
      setCelebrations([]);
      setUndo(undoPayload);
    }
    setAnnounce(`Logged ${amount}, plus ${payload.log.xpEarned} XP.`);
  }

  async function refreshState() {
    const data = await fetchCachedJson<AthleteSnapshot>("/api/state");
    if (data) setJourney(data);
  }

  async function undoLog(logId: string) {
    const response = await fetch(`/api/logs/${encodeURIComponent(logId)}`, {
      method: "DELETE",
    });
    if (!response.ok) return;
    const data = (await response.json()) as { state: AthleteSnapshot };
    setJourney(data.state);
    seedAthleteStateCache(data.state);
    setUndo(null);
    setAnnounce("Set undone. XP, streak, and PRs were recalculated.");
  }

  async function completeGuidedSet(entry: GuidedSetLog) {
    const response = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseId: entry.exerciseId,
        exerciseName: entry.exerciseName,
        reps: entry.reps,
        sets: 1,
        holdSeconds: entry.holdSeconds ?? null,
        source: "guided",
        transcript: `Guided set ${entry.setNumber}: ${entry.exerciseName}`,
        languageCode: journey?.profile.preferredLanguage ?? "en-IN",
      }),
    });
    if (!response.ok) {
      throw new Error("Could not save the guided set.");
    }
    const saved = (await response.json()) as {
      log: {
        id: string;
        exerciseName: string;
        reps: number;
        holdSeconds: number | null;
        xpEarned: number;
      };
      celebrations?: string[];
      state: AthleteSnapshot;
    };
    notePersistedLog(saved);
  }

  async function completeGuidedDay(dayNumber: number) {
    const response = await fetch("/api/plan-days", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dayNumber }),
    });
    if (!response.ok) return;
    const saved = (await response.json()) as { state: AthleteSnapshot };
    setJourney(saved.state);
    seedAthleteStateCache(saved.state);
    setAnnounce(`Day ${dayNumber} marked complete.`);
  }

  const navHighlight = tabForNavHighlight(view);

  const openPrimaryTab = useCallback((tab: PrimaryTab) => {
    const next: AppView =
      tab === "form" ? (preferFormHubLive() ? "form" : "tutorial") : tab;
    if (next === view || (tab === "form" && (view === "form" || view === "tutorial"))) {
      if (tab === "form" && view !== next) {
        setView(next);
        commitAppScreen({ rqTab: next });
      }
      return;
    }
    setView(next);
    commitAppScreen({ rqTab: next });
    if (next === "plan" || next === "progress") {
      void refreshState();
    }
  }, [view]);

  function openView(next: AppView) {
    if (next === view) return;
    setView(next);
    commitAppScreen({ rqTab: next });
    if (next === "tutorial") {
      void fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventType: "tutorial_viewed" }),
      });
    }
    if (next === "plan" || next === "progress") {
      void refreshState();
    }
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }
      if (event.key >= "1" && event.key <= "5") {
        const next = DESKTOP_NAV[Number(event.key) - 1];
        if (next) openPrimaryTab(next.id);
      } else if (event.key === "m" || event.key === "M") {
        setView("dashboard");
        window.dispatchEvent(new Event("repquest:toggle-mic"));
      } else if (event.key === "?") {
        setShowShortcuts((value) => !value);
      }
    }
    function onAnnounceEvent(event: Event) {
      const detail = (event as CustomEvent<string>).detail;
      if (detail) setAnnounce(detail);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("repquest:announce", onAnnounceEvent);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("repquest:announce", onAnnounceEvent);
    };
  }, [openPrimaryTab]);

  const goal = journey?.profile.goal;
  const level = journey?.profile.level;
  const mobileNav: {
    id: PrimaryTab;
    label: string;
    Icon: typeof HomeIcon;
  }[] = [
    { id: "dashboard", label: "Home", Icon: HomeIcon },
    { id: "plan", label: "Plan", Icon: CalendarIcon },
    { id: "form", label: "Form", Icon: TargetIcon },
    { id: "tree", label: "Skills", Icon: GitBranchIcon },
    { id: "progress", label: "Profile", Icon: UserIcon },
  ];

  const planLanguage: LanguageCode = isLanguageCode(journey?.profile.preferredLanguage ?? "")
    ? (journey?.profile.preferredLanguage as LanguageCode)
    : "en-IN";

  function applyServerState(state: AthleteSnapshot) {
    setJourney(state);
    seedAthleteStateCache(state);
  }

  async function applyPlanLanguage(language: LanguageCode) {
    const response = await fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferredLanguage: language,
        onboardingCompleted: journey?.profile.onboardingCompleted ?? false,
      }),
    });
    if (response.ok) {
      await refreshState();
    }
  }

  function dismissPausedWorkout() {
    clearPausedWorkout();
    setPausedWorkout(null);
    setResumedWorkout(undefined);
  }

  function launchActiveWorkout(session: ActiveWorkoutSession) {
    dismissPausedWorkout();
    setActiveSession(session);
    setSarvamLabOpen(false);
    setAnnounce(`Starting ${session.title}`);
  }

  function openPlanBuilder(primaryFocus?: OnboardingPrimaryFocus) {
    setOnboardingInitialFocus(primaryFocus ?? null);
    setOnboardingOpen(true);
  }

  function trySampleWorkout() {
    const day = sampleWorkoutPlanDay();
    launchActiveWorkout(sessionFromPlanDay(day, planLanguage));
  }

  function resumePausedWorkout() {
    if (!pausedWorkout) return;
    setResumedWorkout(pausedWorkout.workout);
    setActiveSession(pausedWorkout.session);
    setPausedWorkout(null);
    setAnnounce(`Resuming ${pausedWorkout.session.title}`);
  }

  function pauseLiveWorkout(bundle: PausedWorkoutBundle) {
    setPausedWorkout(bundle);
    setActiveSession(null);
    setResumedWorkout(undefined);
    setAnnounce("Workout paused — tap Resume workout when you are ready.");
  }

  function endLiveWorkout() {
    dismissPausedWorkout();
    setActiveSession(null);
  }

  const coachPersona: CoachPersona = journey?.userProfile?.coachPersona ?? "encouraging";
  const currentStreak = journey?.profile.currentStreak ?? 0;

  const swipeBlocked = Boolean(
    activeSession ||
      sarvamLabOpen ||
      walkthroughOpen ||
      (onboardingOpen && !journey?.userProfile?.onboardingCompleted) ||
      bossFight ||
      coachCallOpen ||
      excuseDestroyerOpen ||
      showShortcuts,
  );

  const activePrimaryIndex = primaryTabIndex(navHighlight);

  const handleSwipeTabIndex = useCallback(
    (index: number) => {
      const tab = PRIMARY_TAB_ORDER[index];
      if (!tab) return;
      openPrimaryTab(tab as PrimaryTab);
    },
    [openPrimaryTab],
  );

  const planPanel = (
    <>
      <AppTopBar
        language={planLanguage}
        onLanguageChange={(code) => void applyPlanLanguage(code)}
        onOpenSarvamLab={() => setSarvamLabOpen(true)}
      />
      <ReleasePlanCard languageCode={planLanguage} onStartWorkout={launchActiveWorkout} />
      <main className="mx-auto max-w-7xl overflow-x-hidden px-4 py-4">
        {releasePlan.status === "off" ? (
          <>
            <GuidedWorkoutModeLazy
              key={`${goal ?? "first_pullup"}-${level ?? "beginner"}-${journey?.profile.preferredLanguage ?? "en-IN"}`}
              goal={goal && isResolutionGoal(goal) ? goal : "first_pullup"}
              level={level && isAthleteLevel(level) ? level : "beginner"}
              languageCode={journey?.profile.preferredLanguage ?? "en-IN"}
              coachPersona={journey?.userProfile?.coachPersona ?? "encouraging"}
              equipment={journey?.userProfile?.equipment ?? "none"}
              adaptiveMode={journey?.userProfile?.adaptiveMode ?? "none"}
              onAdaptiveModeChange={(mode) => {
                void fetch("/api/profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ adaptiveMode: mode }),
                }).then(async (res) => {
                  if (res.ok) {
                    const data = (await res.json()) as { state: AthleteSnapshot };
                    setJourney(data.state);
                    seedAthleteStateCache(data.state);
                  }
                });
              }}
              completedDays={journey?.completedDays ?? []}
              currentStreak={journey?.profile.currentStreak ?? 0}
              onCompleteSet={completeGuidedSet}
              onCompleteDay={(dayNumber) => {
                void completeGuidedDay(dayNumber);
              }}
              onStartWorkout={(day) => launchActiveWorkout(sessionFromPlanDay(day, planLanguage))}
              onStartRecovery={launchActiveWorkout}
              onRecoveryQuickComplete={async (group) => {
                const response = await fetch("/api/profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "completeRecovery", soreGroup: group }),
                });
                if (response.ok) {
                  const data = (await response.json()) as { state: AthleteSnapshot };
                  setJourney(data.state);
                  seedAthleteStateCache(data.state);
                  setAnnounce("Recovery logged — +20 XP, streak protected.");
                }
              }}
              onRecoveryAnnounce={setAnnounce}
            />
            <ProgramsLibraryLazy languageCode={planLanguage} onStartDay={launchActiveWorkout} />
            <WarmupCollapsibleCard languageCode={planLanguage} />
            <WorkoutBuilderCard
              language={journey?.profile.preferredLanguage ?? "en-IN"}
              level={level && isAthleteLevel(level) ? level : "beginner"}
              onLogged={notePersistedLog}
              onStartWorkout={(plan) =>
                launchActiveWorkout(sessionFromBuilderPlan(plan.title, plan.exercises, planLanguage))
              }
            />
          </>
        ) : releasePlan.status === "ready" ? (
          <>
            <WarmupCollapsibleCard languageCode={planLanguage} />
          </>
        ) : null}
      </main>
    </>
  );

  function dashboardViewForTab(tab: PrimaryTab): AppView {
    if (tab === "form") return preferFormHubLive() ? "form" : "tutorial";
    return tab;
  }

  const dashboardPanel = (tab: PrimaryTab, tabActive = true) => (
    <DashboardLazy
      view={dashboardViewForTab(tab)}
      hideNav
      tabActive={tabActive}
      snapshot={journey}
      onSnapshot={(state) => {
        setJourney(state);
        seedAthleteStateCache(state);
      }}
      onPersistedLog={notePersistedLog}
      onAnnounce={setAnnounce}
      onOpenSarvamLab={() => setSarvamLabOpen(true)}
      onChangeView={openView}
      onStartWorkout={launchActiveWorkout}
      onOpenPlanBuilder={openPlanBuilder}
      onTrySampleWorkout={trySampleWorkout}
      formMovementPick={formMovementPick}
      onFormMovementPick={setFormMovementPick}
      onLaunchBossFight={setBossFight}
      devResetRef={devResetRef}
      onPreviewCoachCall={openCoachCallPreview}
    />
  );

  const renderSwipePanel = (index: number, tabActive: boolean) => {
    const tab = PRIMARY_TAB_ORDER[index];
    if (tab === "plan") return planPanel;
    return dashboardPanel(tab as PrimaryTab, tabActive);
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#111110] max-md:pb-[calc(108px+env(safe-area-inset-bottom,0px))] md:pb-8">
      {pausedWorkout ? (
        <div className="mx-auto max-w-7xl px-4 pt-2">
          <div className="rounded-2xl border border-[#ea580c]/30 bg-[#191918] p-4">
            <p className="text-sm font-semibold text-[#f5f4f0]">Workout in progress</p>
            <p className="mt-1 text-xs text-[#9b9993]">{pausedWorkout.session.title}</p>
            <button
              type="button"
              onClick={resumePausedWorkout}
              className="mt-3 min-h-[48px] w-full rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white md:w-auto md:min-w-[12rem]"
            >
              Resume workout
            </button>
          </div>
        </div>
      ) : null}
      <nav className="mx-auto hidden max-w-7xl flex-wrap gap-2 px-4 pt-2 md:flex">
        {DESKTOP_NAV.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => openPrimaryTab(item.id)}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-emerald-400 ${
              navHighlight === item.id ? "bg-[#ea580c] text-white" : "border border-white/10 bg-white/5"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {mobileTabSwipe ? (
        <InstaTabSwipeViewport
          activeIndex={activePrimaryIndex}
          tabCount={PRIMARY_TAB_ORDER.length}
          disabled={swipeBlocked}
          onIndexCommit={handleSwipeTabIndex}
          renderPanel={(index, visible) => renderSwipePanel(index, visible)}
        />
      ) : view === "plan" ? (
        planPanel
      ) : (
        <DashboardLazy
          view={view}
          hideNav
          snapshot={journey}
          onSnapshot={(state) => {
            setJourney(state);
            seedAthleteStateCache(state);
          }}
          onPersistedLog={notePersistedLog}
          onAnnounce={setAnnounce}
          onOpenSarvamLab={() => setSarvamLabOpen(true)}
          onChangeView={openView}
          onStartWorkout={launchActiveWorkout}
          onOpenPlanBuilder={openPlanBuilder}
          onTrySampleWorkout={trySampleWorkout}
          formMovementPick={formMovementPick}
          onFormMovementPick={setFormMovementPick}
          onLaunchBossFight={setBossFight}
          devResetRef={devResetRef}
          onPreviewCoachCall={openCoachCallPreview}
        />
      )}

      {navHighlight === "dashboard" && streakCoachChip ? (
        <div className="mx-auto max-w-7xl px-4 pt-2">
          <button
            type="button"
            onClick={openCoachCallFromStreakChip}
            className="w-full rounded-full border border-white/[0.08] bg-[#191918]/90 px-4 py-2.5 text-left text-xs text-[#9b9993] focus-visible:ring-2 focus-visible:ring-[#ea580c]/40"
          >
            Streak at risk —{" "}
            <span className="font-semibold text-[#f5f4f0]">tap for a quiet coach check-in</span>
          </button>
        </div>
      ) : null}

      {bossFight ? (
        <BossFightLazy
          launch={bossFight}
          languageCode={planLanguage}
          onClose={() => setBossFight(null)}
          onPersistedLog={notePersistedLog}
          onBossVictory={() => void playCricketBossCommentary(planLanguage)}
        />
      ) : null}

      <IncomingCoachCallLazy
        open={coachCallOpen}
        persona={coachPersona}
        languageCode={planLanguage}
        streak={Math.max(1, currentStreak)}
        onDecline={closeCoachCall}
        onStartRecovery={() => {
          closeCoachCall();
          launchActiveWorkout(buildRecoverySession("upper_back", planLanguage));
        }}
        onOpenExcuseVoice={() => {
          closeCoachCall();
          setExcuseDestroyerOpen(true);
        }}
      />

      <ExcuseDestroyerSheetLazy
        open={excuseDestroyerOpen}
        onClose={() => setExcuseDestroyerOpen(false)}
        languageCode={planLanguage}
        coachPersona={coachPersona}
        onStartMicroQuest={(session) => {
          setExcuseDestroyerOpen(false);
          launchActiveWorkout(session);
        }}
      />

      <SarvamLabDrawerLazy
        open={sarvamLabOpen}
        languageCode={planLanguage}
        onClose={() => setSarvamLabOpen(false)}
        onRefreshState={applyServerState}
        onStartWorkout={launchActiveWorkout}
        onResetDemo={() => devResetRef.current?.()}
        onStartTour={() => {
          setSarvamLabOpen(false);
          setWalkthroughOpen(true);
        }}
      />

      <OnboardingFlow
        open={onboardingOpen && !journey?.userProfile.onboardingCompleted}
        initialPrimaryFocus={onboardingInitialFocus}
        onClose={() => {
          setOnboardingOpen(false);
          setOnboardingInitialFocus(null);
        }}
        onComplete={(state) => {
          setJourney(state);
          setOnboardingOpen(false);
          setOnboardingInitialFocus(null);
        }}
        onStartDayOne={(session) => launchActiveWorkout(session)}
      />

      <AppWalkthroughLazy
        open={walkthroughOpen}
        onClose={() => setWalkthroughOpen(false)}
        onJumpToTab={openView}
        onOpenTools={() => setSarvamLabOpen(true)}
      />

      {activeSession ? (
        <LiveWorkoutSessionLazy
          session={activeSession}
          initialWorkout={resumedWorkout}
          onPause={pauseLiveWorkout}
          onEnd={endLiveWorkout}
          onComplete={(state) => {
            applyServerState(state);
            dismissPausedWorkout();
            setView("progress");
          }}
          onPersistedLog={notePersistedLog}
          onOpenForm={(movement) => {
            setFormMovementPick(movement);
            setView("form");
          }}
          onOpenVerify={(movement) => {
            setFormMovementPick(movement);
            setView("form");
          }}
        />
      ) : null}

      <UndoToast toast={undo} onUndo={(logId) => void undoLog(logId)} onDismiss={dismissUndo} />
      <CelebrationToast kinds={celebrations} onDone={dismissCelebration} />
      <div className="sr-only" aria-live="polite">
        {announce}
      </div>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#111110]/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
        data-rq-no-tactile=""
        aria-label="Main navigation"
      >
        <div className="grid grid-cols-5">
          {mobileNav.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openPrimaryTab(item.id)}
              className={`flex min-h-[56px] select-none flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium focus-visible:ring-2 focus-visible:ring-[#ea580c]/40 ${
                navHighlight === item.id ? "text-[#ea580c]" : "text-[#9b9993]"
              }`}
            >
              <item.Icon size={20} aria-hidden />
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {showShortcuts ? (
        <div className="fixed bottom-20 left-4 z-50 rounded-2xl border border-white/10 bg-[#121722] px-4 py-3 text-xs text-[#d7e0ee] shadow-2xl md:bottom-4">
          <p className="font-semibold text-white">Keyboard shortcuts</p>
          <p>1–5 switch tabs</p>
          <p>M toggles the mic</p>
          <p>Esc closes dialogs</p>
          <p>? toggles this help</p>
        </div>
      ) : null}
    </div>
  );
}
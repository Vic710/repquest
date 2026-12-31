"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DoubtSolverPanel } from "@/components/DoubtSolverPanel";
import {
  fetchAthleteStateOnce,
  mergeAthleteSnapshotPreferNewer,
  seedAthleteStateCache,
} from "@/components/fetchAthleteState";
import { isAthleteSnapshotNewer } from "@/lib/athleteSnapshotFreshness";
import type { VideoVerifyResult } from "@/components/VideoVerifyPanel";
import {
  CheckCircleIcon,
  FlameIcon,
  MicIcon,
  ShieldIcon,
  SlidersIcon,
  StopIcon,
  TrophyIcon,
} from "@/components/Icons";
import { skillNodeForExercise } from "@/lib/exerciseKb";
import { ClonedVoiceToggle } from "@/components/ClonedVoiceToggle";
import { ExcuseDestroyerSheet } from "@/components/ExcuseDestroyerSheet";
import { FormHubSegment } from "@/components/FormHubSegment";
import { DailyChallengeCard } from "@/components/DailyChallengeCard";
import { DailyCheckInCard } from "@/components/DailyCheckInCard";
import { TodaysSessionCard } from "@/components/TodaysSessionCard";
import { HomeLeaderboardCard } from "@/components/home/HomeLeaderboardCard";
import { HomeSkillMilestoneCard } from "@/components/home/HomeSkillMilestoneCard";
import { HomePreOnboardingHero } from "@/components/home/HomePreOnboardingHero";
import { ReleaseTodayCard } from "@/components/release/ReleasePlanCard";
import { useReleasePlan } from "@/components/release/ReleasePlanProvider";
import { releaseWorkout, selectReleaseSession } from "@/lib/releasePlanSession";
import { HomeWeekConsistencyStrip } from "@/components/home/HomeWeekConsistencyStrip";
import {
  shouldShowPersonalizedWorkoutHero,
  shouldShowPreOnboardingHero,
} from "@/lib/homePreOnboarding";
import type { OnboardingPrimaryFocus } from "@/lib/onboardingFlow";
import { sessionFromPlanDay, type ActiveWorkoutSession } from "@/lib/activeWorkout";
import { resolvePlanDayForAthlete } from "@/lib/athletePlan";
import { resolveStarterPlanDay } from "@/lib/starterPlan";
import { preferFormHubLive, setFormHubPreferLive } from "@/lib/formHubPref";
import {
  generateResolutionPlan,
  getPlanCompletionStats,
  isAthleteLevel,
  isResolutionGoal,
} from "@/lib/workoutPlans";
import {
  IDLE_COACH_PIPELINE,
  publishCoachPipeline,
  type CoachPipelineState,
} from "@/lib/coachPipelineBus";
import { useAppScreenHistoryRestore, useCommitAppScreen } from "@/lib/useAppScreenHistory";
import type { SoreMuscleGroup } from "@/lib/recovery";
import {
  COACH_PERSONA_LABELS,
  COACH_PERSONAS,
  type CoachPersona,
} from "@/lib/userProfile";
import {
  CORE_TUTORIAL_MOVES,
  isProxiedTutorialRig,
  moveForNode,
  type TutorialMove,
} from "@/lib/tutorialMoves";
import type { FormMovementId } from "@/lib/pose";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { canonicalXpEarned, type AthleteGoal, type AthleteLevel, type SetSource } from "@/lib/retention";
import { nextRankProgress } from "@/lib/habit";
import { pluralUnit } from "@/lib/plural";
import {
  CALISTHENICS_KB,
  TRACKS,
  getNode,
  mobilityFor,
} from "@/data/calisthenics-kb";
import {
  SKILL_TREE_CURRENT,
  getSkill,
} from "@/data/skill-tree";
import { LIBRARY_MUSCLES, searchLibrary } from "@/lib/rag";
import type { BodyweightExercise } from "@/lib/types";
import { getTutorialForSkill, type SkillTutorial } from "@/data/skill-tutorials";
import { TutorialVideoModal } from "@/components/TutorialVideoModal";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";
import { languageLabel } from "@/lib/autoLanguageMirror";
import { formatRagSourceLabels } from "@/lib/rag";
import {
  buildRoadmapForTrack,
  coachQuestionForSkillNode,
  type SkillRoadmapEntry,
} from "@/lib/skillRoadmap";
import { SKILL_WEB_NODES } from "@/lib/skillWeb";
import type { ProgressLogSlice } from "@/lib/progress";
import {
  adaptiveQuestFromNode,
  beatLastLabelForExercise,
  getComebackPrompt,
  goalToQuestTrack,
  type RescueMicroAction,
} from "@/lib/reminders";
import {
  DEFAULT_PLAYER,
  applySetLog,
  levelFromXp,
  loadPlayer,
  RANK_LADDER,
  rankTitle,
  resetPlayer,
  savePlayer,
  todayStamp,
  xpIntoLevel,
} from "@/lib/progress";
import type {
  CoachDoubtResult,
  CoachResponse,
  CoachSetResult,
  LanguageCode,
  PlayerState,
  SkillNode,
  SkillTrack,
  SttResponse,
  TranslateResponse,
  TtsResponse,
} from "@/lib/types";
import { CoachThinkingIndicator } from "@/components/CoachThinkingIndicator";
import { resolveGoalTabDefaults } from "@/lib/goalTabDefaults";
import { dedupeSourceLabelStrings } from "@/lib/sourceChipDedupe";
import { speakWithPreferredVoice } from "@/lib/ttsClient";

const Exercise3DViewerLazy = dynamic(
  () => import("@/components/TutorialViewer").then((mod) => mod.Exercise3DViewer),
  { ssr: false },
);

const FormCheckerLazy = dynamic(
  () => import("@/components/FormChecker").then((mod) => ({ default: mod.FormChecker })),
  { ssr: false, loading: () => (
    <section className="rq-card rounded-2xl p-6 text-sm text-[#9b9993]">Loading form check…</section>
  ) },
);

const ProgressJourneyLazy = dynamic(
  () => import("@/components/ProgressJourney").then((mod) => ({ default: mod.ProgressJourney })),
  { ssr: false, loading: () => (
    <section className="rq-card rounded-2xl p-5 text-sm text-[#9b9993]">Loading progress…</section>
  ) },
);

const SkillRoadmapPanelLazy = dynamic(
  () =>
    import("@/components/SkillRoadmapView").then((mod) => ({ default: mod.SkillRoadmapPanel })),
  { ssr: false, loading: () => (
    <section className="rq-card rounded-2xl p-6 text-sm text-[#9b9993]">Loading skills…</section>
  ) },
);

const QuickSetupModalLazy = dynamic(
  () => import("@/components/QuickSetupModal").then((mod) => ({ default: mod.QuickSetupModal })),
  { ssr: false },
);

type AppView = "dashboard" | "form" | "tutorial" | "tree" | "plan" | "progress";

const MANUAL_EXERCISES = [
  { id: "pull-ups", name: "Pull-Ups", hold: false },
  { id: "push-standard", name: "Push-Ups", hold: false },
  { id: "push-dips", name: "Dips", hold: false },
  { id: "legs-squat", name: "Squats", hold: false },
  { id: "core-lsit", name: "L-Sit Hold", hold: true },
  { id: "core-plank", name: "Plank", hold: true },
] as const;

const QUICK_SETS = [
  "Aaj 8 pull ups kiye, last 2 mein kipping hui",
  "Completed 3x10 diamond push-ups clean",
  "L-sit hold 20 seconds, hip flexors cramping",
];

function pickMimeType(): string {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string; details?: string };
    return data.error || data.details || `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

const TRANSLITERATE_LANGUAGES: LanguageCode[] = [
  "en-IN",
  "hi-IN",
  "mr-IN",
  "ta-IN",
  "te-IN",
  "bn-IN",
];

export const SARVAM_LAB_BUTTON_CLASS =
  "rq-btn-secondary inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-[#ea580c]/50";

export function Dashboard({
  view: controlledView,
  hideNav = false,
  snapshot = null,
  onSnapshot,
  onPersistedLog,
  onAnnounce,
  onOpenSarvamLab,
  onChangeView,
  formMovementPick: controlledFormMovementPick = null,
  onFormMovementPick,
  onStartWorkout,
  onOpenPlanBuilder,
  onTrySampleWorkout,
  onLaunchBossFight,
  devResetRef,
  onPreviewCoachCall,
  tabActive = true,
}: {
  view?: AppView;
  hideNav?: boolean;
  tabActive?: boolean;
  snapshot?: AthleteSnapshot | null;
  onSnapshot?: (snapshot: AthleteSnapshot) => void;
  onPersistedLog?: (payload: {
    log: { id: string; exerciseName: string; reps: number; holdSeconds: number | null; xpEarned: number };
    celebrations?: string[];
    state: AthleteSnapshot;
  }) => void;
  onAnnounce?: (message: string) => void;
  onOpenSarvamLab?: () => void;
  onChangeView?: (view: AppView) => void;
  formMovementPick?: FormMovementId | null;
  onFormMovementPick?: (movement: FormMovementId) => void;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
  onOpenPlanBuilder?: (primaryFocus?: OnboardingPrimaryFocus) => void;
  onTrySampleWorkout?: () => void;
  onLaunchBossFight?: (launch: import("@/components/BossFight").BossFightLaunch) => void;
  devResetRef?: React.MutableRefObject<(() => void) | null>;
  onPreviewCoachCall?: () => void;
} = {}) {
  const [player, setPlayer] = useState<PlayerState>(DEFAULT_PLAYER);
  const [hydrated, setHydrated] = useState(false);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(null);
  const [track, setTrack] = useState<SkillTrack>(() =>
    resolveGoalTabDefaults({}).track,
  );
  const [selectedNodeId, setSelectedNodeId] = useState(
    () => resolveGoalTabDefaults({}).skillId,
  );
  const [draft, setDraft] = useState("");
  const [doubt, setDoubt] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [coach, setCoach] = useState<CoachResponse | null>(null);
  const [coachReplyText, setCoachReplyText] = useState<string | null>(null);
  const [coachMirrorLabel, setCoachMirrorLabel] = useState<string | null>(null);
  const [coachScriptRoman, setCoachScriptRoman] = useState(true);
  const [lidBusy, setLidBusy] = useState(false);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [pipeline, setPipelineState] = useState<CoachPipelineState>(IDLE_COACH_PIPELINE);
  const setPipeline = useCallback(
    (update: CoachPipelineState | ((prev: CoachPipelineState) => CoachPipelineState)) => {
      setPipelineState((prev) => {
        const next = typeof update === "function" ? update(prev) : update;
        publishCoachPipeline(next);
        return next;
      });
    },
    [],
  );
  const [roadmapSubView, setRoadmapSubView] = useState<"web" | "list">(() => {
    if (typeof window === "undefined") return "web";
    return window.matchMedia("(max-width: 639px)").matches ? "list" : "web";
  });
  const [skillsWebNode, setSkillsWebNode] = useState(
    () => resolveGoalTabDefaults({}).skillWebNodeId,
  );
  const commitScreen = useCommitAppScreen();

  useAppScreenHistoryRestore((state) => {
    if (state.rqSkillsMode) setRoadmapSubView(state.rqSkillsMode);
    if (state.rqSkillsWebNode) setSkillsWebNode(state.rqSkillsWebNode);
    if (state.rqSkillNode) setSelectedNodeId(state.rqSkillNode);
    if (state.rqFormPanel) setFormPanelModePick(state.rqFormPanel);
    if (state.rqFormMovement) {
      if (onFormMovementPick) onFormMovementPick(state.rqFormMovement);
      else setLocalFormMovementPick(state.rqFormMovement);
    }
  });
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const releasePlan = useReleasePlan();
  const [playing, setPlaying] = useState(false);
  const [formCritique, setFormCritique] = useState<string | null>(null);
  const [formAudioUrl, setFormAudioUrl] = useState<string | null>(null);
  const [formPlaying, setFormPlaying] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [internalView, setInternalView] = useState<AppView>("dashboard");
  const view = controlledView ?? internalView;
  const navigateTo = useCallback(
    (next: AppView) => {
      if (onChangeView) onChangeView(next);
      else setInternalView(next);
    },
    [onChangeView],
  );
  const [journey, setJourneyState] = useState<AthleteSnapshot | null>(null);
  const [persistedXpEarned, setPersistedXpEarned] = useState<number | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualExercise, setManualExercise] = useState("pull-ups");
  const [manualReps, setManualReps] = useState(8);
  const onSnapshotRef = useRef(onSnapshot);
  useEffect(() => {
    onSnapshotRef.current = onSnapshot;
  }, [onSnapshot]);
  const setJourney = useCallback(
    (next: AthleteSnapshot | null) => {
      if (!next) {
        setJourneyState(null);
        return;
      }
      const merged = mergeAthleteSnapshotPreferNewer(next, snapshot);
      setJourneyState(merged);
      if (!snapshot?.player || isAthleteSnapshotNewer(merged, snapshot)) {
        onSnapshotRef.current?.(merged);
      }
    },
    [snapshot],
  );
  const [showQuickSetup, setShowQuickSetup] = useState(false);
  const [quickSetupSaving, setQuickSetupSaving] = useState(false);
  const [profileToast, setProfileToast] = useState<string | null>(null);
  const [excuseDestroyerOpen, setExcuseDestroyerOpen] = useState(false);
  const [tutorialMovePick, setTutorialMovePick] = useState<TutorialMove | null>(null);
  const [localFormMovementPick, setLocalFormMovementPick] = useState<FormMovementId | null>(null);
  const [formPanelModePick, setFormPanelModePick] = useState<"live" | "verify" | null>(null);
  const [doubtCoachSeed, setDoubtCoachSeed] = useState<string | null>(null);
  const formMovementPick = controlledFormMovementPick ?? localFormMovementPick;
  const openFormChecker = useCallback(
    (movement: FormMovementId, panel: "live" | "verify" = "live") => {
      if (onFormMovementPick) onFormMovementPick(movement);
      else setLocalFormMovementPick(movement);
      setFormPanelModePick(panel);
      navigateTo("form");
      commitScreen({
        rqTab: "form",
        rqFormMovement: movement,
        rqFormPanel: panel,
      });
    },
    [commitScreen, navigateTo, onFormMovementPick],
  );
  const [translatedCues, setTranslatedCues] = useState<string[] | null>(null);
  const translationCache = useRef<Record<string, string[]>>({});

  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const formAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const logAnotherDetailsRef = useRef<HTMLDetailsElement>(null);
  const goalDefaultsSyncedRef = useRef(false);
  const tabActiveRef = useRef(tabActive);

  useEffect(() => {
    tabActiveRef.current = tabActive;
  }, [tabActive]);

  useEffect(() => {
    const userProfile = journey?.userProfile ?? snapshot?.userProfile;
    const profile = journey?.profile ?? snapshot?.profile;
    if (!userProfile || !profile || goalDefaultsSyncedRef.current) return;
    goalDefaultsSyncedRef.current = true;
    const defaults = resolveGoalTabDefaults({
      resolutionGoal: userProfile.goal,
      athleteGoal: profile.goal,
      primaryFocus: userProfile.primaryFocus,
    });
    setTrack(defaults.track);
    setSelectedNodeId(defaults.skillId);
    setSkillsWebNode(defaults.skillWebNodeId);
    if (controlledFormMovementPick == null && localFormMovementPick == null) {
      setLocalFormMovementPick(defaults.formMovementId);
      onFormMovementPick?.(defaults.formMovementId);
    }
  }, [
    journey,
    snapshot,
    controlledFormMovementPick,
    localFormMovementPick,
    onFormMovementPick,
  ]);

  const saveUserProfile = useCallback(
    (body: Record<string, unknown>, toastMessage?: string) => {
      setQuickSetupSaving(true);
      return fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
        .then((response) => (response.ok ? response.json() : null))
        .then(
          (data: { state?: AthleteSnapshot; profile?: { language?: LanguageCode } } | null) => {
            if (data?.state?.player) {
              seedAthleteStateCache(data.state);
              setJourney(data.state);
              setPlayer(data.state.player);
              if (data.profile?.language) {
                setPlayer((current) => ({ ...current, language: data.profile!.language! }));
              }
            }
            if (toastMessage) {
              setProfileToast(toastMessage);
              window.setTimeout(() => setProfileToast(null), 3200);
            }
            return data;
          },
        )
        .finally(() => setQuickSetupSaving(false));
    },
    [setJourney],
  );

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setPlayer(loadPlayer());
      setHydrated(true);
    });
    if (!snapshot?.player) {
      fetchAthleteStateOnce()
        .then((data) => {
          if (cancelled || !data?.player) return;
          const merged = mergeAthleteSnapshotPreferNewer(data, snapshot);
          if (snapshot?.player && !isAthleteSnapshotNewer(merged, snapshot)) return;
          setJourneyState(merged);
          setPlayer(merged.player);
        })
        .catch(() => undefined);
    }
    fetch("/api/health")
      .then((response) => response.json())
      .then((data: { sarvamConfigured?: boolean }) => {
        if (!cancelled) {
          setSarvamConfigured(Boolean(data.sarvamConfigured));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSarvamConfigured(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [setJourney, snapshot?.player]);

  useEffect(() => {
    if (!snapshot?.player) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setJourneyState(snapshot);
      setPlayer(snapshot.player);
    });
    return () => {
      cancelled = true;
    };
  }, [snapshot]);

  useEffect(() => {
    if (!devResetRef) return;
    const resetDemo = () => {
      resetPlayer();
      void fetch("/api/state")
        .then((response) => (response.ok ? response.json() : null))
        .then((data: AthleteSnapshot | null) => {
          if (data?.player) {
            setJourney(data);
            setPlayer(data.player);
          }
        });
      setCoach(null);
      setTranscript("");
      setPipeline(IDLE_COACH_PIPELINE);
      setError(null);
    };
    devResetRef.current = resetDemo;
    return () => {
      devResetRef.current = null;
    };
  }, [devResetRef, setJourney, setPipeline]);

  useEffect(() => {
    if (hydrated) {
      savePlayer(player);
    }
  }, [player, hydrated]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((trackItem) => trackItem.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      if (formAudioUrl) {
        URL.revokeObjectURL(formAudioUrl);
      }
    };
  }, [formAudioUrl]);

  const level = levelFromXp(player.xp);
  const xpBar = xpIntoLevel(player.xp);
  const questTrack = goalToQuestTrack(journey?.profile.goal ?? journey?.userProfile?.goal);
  const questNode =
    getNode(player.currentNodeByTrack[questTrack]) ??
    getNode(player.currentNodeByTrack.pull) ??
    CALISTHENICS_KB[2];
  const adaptiveQuest = useMemo(
    (): RescueMicroAction => adaptiveQuestFromNode(questNode),
    [questNode],
  );
  const setsTodayCount = useMemo(
    () => (journey?.todaySets ?? []).reduce((sum, log) => sum + log.sets, 0),
    [journey?.todaySets],
  );
  const questSets = setsTodayCount;
  const onboardingCompleted = journey?.userProfile?.onboardingCompleted ?? false;
  const showPreOnboardingHero = releasePlan.status === "off" && shouldShowPreOnboardingHero(onboardingCompleted);
  const showDayOneHero = shouldShowPersonalizedWorkoutHero(
    onboardingCompleted,
    journey?.completedDays?.length ?? 0,
  );
  const dayOnePlan = useMemo(() => {
    if (!journey || !showDayOneHero) return null;
    const { goal, level } = journey.profile;
    if (!isResolutionGoal(goal) || !isAthleteLevel(level)) return null;
    const equipment = journey.userProfile.equipment ?? "none";
    const profileGoal = journey.userProfile.goal;
    return resolveStarterPlanDay(equipment, profileGoal, level);
  }, [journey, showDayOneHero]);
  const beatLastQuest = useMemo(() => {
    const history = (journey?.progressLogs ?? journey?.recentLogs ?? []).map((log) => ({
      exerciseId: log.exerciseId,
      exerciseName: log.exerciseName,
      reps: log.reps,
      holdSeconds: log.holdSeconds,
    }));
    const isHold = adaptiveQuest.holdSeconds != null && adaptiveQuest.holdSeconds > 0;
    return beatLastLabelForExercise(
      history,
      adaptiveQuest.exerciseId,
      adaptiveQuest.exerciseName,
      isHold,
    );
  }, [adaptiveQuest, journey?.progressLogs, journey?.recentLogs]);
  const questTarget = Math.max(1, journey?.profile.dailyTargetSets ?? 3);
  const questProgress = Math.min(100, Math.round((questSets / questTarget) * 100));
  const nextUnlock = questNode.nextNodeId
    ? getNode(questNode.nextNodeId)?.name
    : "Track complete";
  const selectedNode = getSkill(selectedNodeId) ?? getNode(selectedNodeId) ?? questNode;
  const progressLogSlices = useMemo((): ProgressLogSlice[] => {
    const logs = journey?.progressLogs ?? journey?.recentLogs ?? [];
    return logs.map((log) => ({
      loggedAt: log.loggedAt,
      exerciseName: log.exerciseName,
      reps: log.reps,
      sets: log.sets,
      holdSeconds: log.holdSeconds,
      verified: log.verified,
      formScore: log.formScore,
    }));
  }, [journey]);
  const roadmapEntries = useMemo(
    () => buildRoadmapForTrack(track, progressLogSlices, player.masteredNodeIds),
    [track, progressLogSlices, player.masteredNodeIds],
  );
  const skillMilestoneEntry = useMemo(() => {
    const inProgress = roadmapEntries.find((entry) => entry.status === "in_progress");
    if (inProgress) return inProgress;
    const available = roadmapEntries.find((entry) => entry.status === "available");
    if (available) return available;
    return roadmapEntries.find((entry) => entry.nodeId === questNode.id) ?? null;
  }, [roadmapEntries, questNode.id]);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryMuscle, setLibraryMuscle] = useState("");
  const [libraryLevel, setLibraryLevel] = useState("");
  const [libraryPick, setLibraryPick] = useState<BodyweightExercise | null>(null);
  const [libraryShowAll, setLibraryShowAll] = useState(false);
  const [libraryTutorialOpen, setLibraryTutorialOpen] = useState<SkillTutorial | null>(null);
  const libraryHits = useMemo(
    () => searchLibrary(libraryQuery, libraryMuscle, libraryLevel),
    [libraryQuery, libraryMuscle, libraryLevel],
  );
  const libraryVisibleHits = useMemo(() => {
    const searching = libraryQuery.trim().length > 0 || libraryMuscle.trim().length > 0;
    if (libraryShowAll || searching) return libraryHits;
    return libraryHits.slice(0, 8);
  }, [libraryHits, libraryShowAll, libraryQuery, libraryMuscle]);
  const libraryExerciseTutorial = useMemo(() => {
    if (!libraryPick) return null;
    return (
      getTutorialForSkill(libraryPick.id) ?? getTutorialForSkill(libraryPick.name)
    );
  }, [libraryPick]);

  useEffect(() => {
    if (view !== "form" && view !== "tutorial") setFormPanelModePick(null);
  }, [view]);

  const formHubMode = view === "tutorial" ? "guide" : "live";
  const switchFormHub = useCallback(
    (mode: "guide" | "live") => {
      setFormHubPreferLive(mode === "live");
      if (mode === "guide") {
        navigateTo("tutorial");
        commitScreen({ rqTab: "tutorial", rqSkillNode: selectedNodeId });
        void fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType: "tutorial_viewed" }),
        });
      } else {
        navigateTo("form");
        commitScreen({ rqTab: "form", rqFormPanel: formPanelModePick ?? "live" });
      }
    },
    [commitScreen, formPanelModePick, navigateTo, selectedNodeId],
  );

  const startTodayPlanWorkout = useCallback(() => {
    if (releasePlan.status !== "off") {
      if (releasePlan.plan && onStartWorkout) {
        const selected = selectReleaseSession(releasePlan.plan, new Date());
        if (selected) onStartWorkout(releaseWorkout(releasePlan.plan, selected.day, player.language));
      }
      return;
    }
    if (!journey || !onStartWorkout) return;
    const { goal, level } = journey.profile;
    if (!isResolutionGoal(goal) || !isAthleteLevel(level)) return;
    const plan = generateResolutionPlan(goal, level);
    const stats = getPlanCompletionStats(plan, journey.completedDays ?? []);
    const dayNumber = stats.nextIncompleteDay ?? 1;
    const day = resolvePlanDayForAthlete(goal, level, dayNumber, journey.userProfile.equipment);
    onStartWorkout(sessionFromPlanDay(day, player.language));
    navigateTo("dashboard");
  }, [journey, navigateTo, onStartWorkout, player.language, releasePlan]);

  const handleRoadmapPractice3D = useCallback(
    (node: SkillNode, entry: SkillRoadmapEntry) => {
      setTrack(node.track);
      setSelectedNodeId(node.id);
      setTutorialMovePick(entry.tutorialMove as TutorialMove);
      navigateTo("tutorial");
      commitScreen({
        rqTab: "tutorial",
        rqSkillNode: node.id,
        rqFormMovement: null,
      });
    },
    [commitScreen, navigateTo],
  );

  const handleRoadmapVerifyVideo = useCallback(
    (node: SkillNode, entry: SkillRoadmapEntry) => {
      if (!entry.formMovementId) return;
      setSelectedNodeId(node.id);
      setFormPanelModePick("verify");
      openFormChecker(entry.formMovementId);
    },
    [openFormChecker],
  );

  const handleRoadmapAskCoach = useCallback((node: SkillNode) => {
    const prompt = coachQuestionForSkillNode(node);
    setSelectedNodeId(node.id);
    setDoubt(prompt);
    setDoubtCoachSeed(prompt);
  }, []);

  const handleRoadmapBossSet = useCallback(
    (node: import("@/lib/skillWeb").SkillWebNodeState, entry: SkillRoadmapEntry) => {
      if (!entry.formMovementId) return;
      onLaunchBossFight?.({
        bossName: node.label,
        exerciseId: node.skillId ?? node.id,
        exerciseName: node.label,
        formMovementId: entry.formMovementId,
        targetReps: node.unit === "reps" ? node.target : 5,
      });
    },
    [onLaunchBossFight],
  );

  async function persistVerifiedVideoSet(result: VideoVerifyResult) {
    if (!result.isVerified) return;
    const response = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseId: selectedNode.id,
        exerciseName: result.exercise,
        reps: result.reps,
        sets: 1,
        source: "form_checker",
        transcript: `Video-verified ${result.reps} ${result.exercise}`,
        languageCode: player.language,
        verified: true,
        formScore: result.avgFormScore,
        verificationMethod: "video_pose",
      }),
    });
    if (!response.ok) {
      setFormError("Could not save the verified set.");
      return;
    }
    const saved = (await response.json()) as {
      log: {
        id: string;
        exerciseName: string;
        reps: number;
        holdSeconds: number | null;
        xpEarned: number;
        verified?: boolean;
        formScore?: number | null;
      };
      xpBonus?: number;
      celebrations?: string[];
      state: AthleteSnapshot;
    };
    seedAthleteStateCache(saved.state);
    setJourney(saved.state);
    setPlayer(saved.state.player);
    onPersistedLog?.({
      log: saved.log,
      celebrations: saved.celebrations,
      state: saved.state,
    });
    const bonus = saved.xpBonus ?? 0;
    onAnnounce?.(
      `Verified ${saved.log.reps} ${saved.log.exerciseName} — ${saved.log.formScore ?? result.avgFormScore}% form, +${bonus} bonus XP.`,
    );
  }

  async function persistManualSet(input: {
    exerciseId: string;
    exerciseName: string;
    reps: number;
    holdSeconds?: number | null;
  }) {
    const response = await fetch("/api/logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        exerciseId: input.exerciseId,
        exerciseName: input.exerciseName,
        reps: input.reps,
        sets: 1,
        holdSeconds: input.holdSeconds ?? null,
        source: "manual",
        transcript: `Manual set: ${input.exerciseName}`,
        languageCode: player.language,
      }),
    });
    if (!response.ok) {
      setError("Could not save the manual set.");
      return;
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
    seedAthleteStateCache(saved.state);
    setJourney(saved.state);
    setPlayer(saved.state.player);
    setPersistedXpEarned(saved.log.xpEarned);
    onPersistedLog?.({
      log: saved.log,
      celebrations: saved.celebrations,
      state: saved.state,
    });
    onAnnounce?.(
      `Logged ${saved.log.holdSeconds ? `${saved.log.holdSeconds} seconds` : `${saved.log.reps} reps`} of ${saved.log.exerciseName}, plus ${saved.log.xpEarned} XP.`,
    );
    const detail = saved.log.holdSeconds
      ? `${saved.log.holdSeconds}s ${saved.log.exerciseName}`
      : `${saved.log.reps} reps ${saved.log.exerciseName}`;
    const cue = `Logged ${detail}. +${saved.log.xpEarned} XP — clean work on today's quest.`;
    setCoach({
      kind: "set",
      coachCue: cue,
      exercise: saved.log.exerciseName,
      reps: saved.log.reps,
      sets: 1,
      holdSeconds: saved.log.holdSeconds,
      xpEarned: saved.log.xpEarned,
      matchedNodeId: input.exerciseId,
      questDelta: 1,
      formNote: "",
      unlockedNext: false,
      latencyMs: 0,
      modelUsed: "local-quick-log",
      ragNodeIds: [],
    });
    setCoachReplyText(cue);
    setTranscript(`Quick log · ${saved.log.exerciseName}`);
    setPipeline((current) => ({ ...current, coach: "done", tts: "active" }));
    if (!tabActiveRef.current) {
      setPipeline((current) => ({ ...current, tts: "skipped" }));
      return;
    }
    void speakWithPreferredVoice(cue, player.language, audioRef).then((spoken) => {
      setPipeline((current) => ({
        ...current,
        tts: spoken.ok ? "done" : "error",
        ttsModel: spoken.voiceMode === "cloned" ? "sarvam-voice-clone" : "bulbul:v4-flash",
      }));
    });
  }

  function updateLanguage(language: LanguageCode) {
    setPlayer((current) => ({ ...current, language }));
    void fetch("/api/onboarding", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        preferredLanguage: language,
        onboardingCompleted: journey?.profile.onboardingCompleted ?? false,
      }),
    });
  }

  async function playBase64(audioBase64: string) {
    const binary = atob(audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    setAudioUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return url;
    });
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    setPlaying(true);
    try {
      await audio.play();
    } catch {
      setPlaying(false);
    }
  }

  async function runCoachLoop(
    text: string,
    options?: {
      skipStt?: boolean;
      mode?: "set" | "doubt" | "auto";
      nodeId?: string;
      sttMs?: number;
      source?: SetSource;
    },
  ) {
    setBusy(true);
    setError(null);
    setCoach(null);
    setCoachMirrorLabel(null);
    setPersistedXpEarned(null);
    setTranscript(text);
    setPipeline({
      stt: options?.skipStt ? "skipped" : "done",
      coach: "active",
      tts: "idle",
      sttMs: options?.sttMs,
    });

    try {
      const coachResponse = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          language_code: player.language,
          mode: options?.mode ?? "auto",
          nodeId: options?.nodeId,
        }),
      });
      if (!coachResponse.ok) {
        throw new Error(await readError(coachResponse));
      }
      const coachData = (await coachResponse.json()) as CoachResponse;
      setCoach(coachData);
      if (coachData.languageAutoSwitched && coachData.detectedLanguage) {
        setCoachMirrorLabel(`Detected: ${languageLabel(coachData.detectedLanguage)}`);
      }
      if (coachData.kind === "doubt") {
        void fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType: "doubt_asked", metadata: { text } }),
        });
      }
      setPipeline((current) => ({
        ...current,
        coach: "done",
        coachMs: coachData.latencyMs,
        tts: "active",
      }));

      if (coachData.kind === "set") {
        setPlayer((current) => applySetLog(current, coachData, text));
        const source: SetSource = options?.source ?? (options?.skipStt ? "quick_chip" : "voice");
        const persisted = await fetch("/api/logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseName: coachData.exercise,
            exerciseId: coachData.matchedNodeId,
            reps: coachData.reps,
            sets: coachData.sets,
            holdSeconds: coachData.holdSeconds,
            source,
            transcript: text,
            coachCue: coachData.coachCue,
            languageCode: coachData.detectedLanguage ?? player.language,
            unlockedNext: coachData.unlockedNext,
          }),
        });
        if (persisted.ok) {
          const saved = (await persisted.json()) as {
            log?: {
              id: string;
              exerciseName: string;
              reps: number;
              holdSeconds: number | null;
              xpEarned: number;
            };
            celebrations?: string[];
            state: AthleteSnapshot;
          };
          seedAthleteStateCache(saved.state);
          setJourney(saved.state);
          setPlayer(saved.state.player);
          if (typeof saved.log?.xpEarned === "number") {
            setPersistedXpEarned(saved.log.xpEarned);
          }
          if (saved.log) {
            onPersistedLog?.({
              log: saved.log,
              celebrations: saved.celebrations,
              state: saved.state,
            });
            onAnnounce?.(
              `Logged ${saved.log.holdSeconds ? `${saved.log.holdSeconds} seconds` : `${saved.log.reps} reps`} of ${saved.log.exerciseName}, plus ${saved.log.xpEarned} XP.`,
            );
          }
        }
      }

      const replyLanguage = coachData.detectedLanguage ?? player.language;
      if (tabActiveRef.current) {
        const spoken = await speakWithPreferredVoice(
          coachData.coachCue,
          replyLanguage,
          audioRef,
        );
        setPipeline((current) => ({
          ...current,
          tts: spoken.ok ? "done" : "error",
          ttsModel: spoken.voiceMode === "cloned" ? "sarvam-voice-clone" : "bulbul:v4-flash",
        }));
        if (!spoken.ok) {
          throw new Error("TTS playback failed");
        }
      } else {
        setPipeline((current) => ({
          ...current,
          tts: "skipped",
        }));
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Coach loop failed";
      setError(message);
      setPipeline((current) => ({
        ...current,
        coach: current.coach === "done" ? "done" : "error",
        tts: current.coach === "done" ? "error" : current.tts,
      }));
    } finally {
      setBusy(false);
    }
  }

  async function handleAudioBlob(blob: Blob) {
    setBusy(true);
    setError(null);
    setCoach(null);
    setTranscript("");
    setPipeline({ stt: "active", coach: "idle", tts: "idle" });

    try {
      const form = new FormData();
      const extension = blob.type.includes("mp4") ? "mp4" : "webm";
      form.set("file", blob, `set.${extension}`);
      form.set("language_code", player.language);
      const sttResponse = await fetch("/api/stt", { method: "POST", body: form });
      if (!sttResponse.ok) {
        throw new Error(await readError(sttResponse));
      }
      const sttData = (await sttResponse.json()) as SttResponse;
      setTranscript(sttData.transcript);
      setPipeline({
        stt: "done",
        coach: "active",
        tts: "idle",
        sttMs: sttData.latencyMs,
      });
      setBusy(false);
      await runCoachLoop(sttData.transcript, {
        skipStt: false,
        sttMs: sttData.latencyMs,
      });
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Speech recognition failed";
      setError(message);
      setPipeline({ stt: "error", coach: "idle", tts: "idle" });
      setBusy(false);
    }
  }

  async function toggleRecording() {
    if (recording) {
      mediaRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((trackItem) => trackItem.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        void handleAudioBlob(blob);
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone permission is needed for hands-free logging.");
    }
  }

  function openVoiceSpotter() {
    const details = logAnotherDetailsRef.current;
    if (details) {
      details.open = true;
      window.requestAnimationFrame(() => {
        details.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    }
    void toggleRecording();
  }

  function replayAudio() {
    if (!audioRef.current) return;
    audioRef.current.currentTime = 0;
    setPlaying(true);
    void audioRef.current.play();
  }

  async function playFormBase64(audioBase64: string) {
    const binary = atob(audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    setFormAudioUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return url;
    });
    const audio = new Audio(url);
    formAudioRef.current = audio;
    audio.onended = () => setFormPlaying(false);
    setFormPlaying(true);
    try {
      await audio.play();
    } catch {
      setFormPlaying(false);
    }
  }

  function replayFormAudio() {
    if (!formAudioRef.current) return;
    formAudioRef.current.currentTime = 0;
    setFormPlaying(true);
    void formAudioRef.current.play();
  }

  async function runFormCoachLoop(
    text: string,
    options?: {
      mode?: "set" | "doubt";
      nodeId?: string;
      source?: SetSource;
    },
  ) {
    setFormBusy(true);
    setFormError(null);
    setFormCritique(null);
    try {
      const coachResponse = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          language_code: player.language,
          mode: options?.mode ?? "doubt",
          nodeId: options?.nodeId,
        }),
      });
      if (!coachResponse.ok) {
        throw new Error(await readError(coachResponse));
      }
      const coachData = (await coachResponse.json()) as CoachResponse;
      const critique =
        coachData.kind === "doubt" ? coachData.answer : coachData.coachCue;
      setFormCritique(critique);
      if (coachData.kind === "doubt") {
        void fetch("/api/events", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType: "doubt_asked", metadata: { text } }),
        });
      }
      if (coachData.kind === "set") {
        setPlayer((current) => applySetLog(current, coachData, text));
        const persisted = await fetch("/api/logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseName: coachData.exercise,
            exerciseId: coachData.matchedNodeId,
            reps: coachData.reps,
            sets: coachData.sets,
            holdSeconds: coachData.holdSeconds,
            source: options?.source ?? "form_checker",
            transcript: text,
            coachCue: coachData.coachCue,
            languageCode: player.language,
            unlockedNext: coachData.unlockedNext,
          }),
        });
        if (persisted.ok) {
          const saved = (await persisted.json()) as {
            log?: {
              id: string;
              exerciseName: string;
              reps: number;
              holdSeconds: number | null;
              xpEarned: number;
            };
            celebrations?: string[];
            state: AthleteSnapshot;
          };
          setJourney(saved.state);
          setPlayer(saved.state.player);
          if (saved.log) {
            onPersistedLog?.({
              log: saved.log,
              celebrations: saved.celebrations,
              state: saved.state,
            });
          }
        }
      }
      if (tabActiveRef.current) {
        const spoken = await speakWithPreferredVoice(
          coachData.coachCue,
          player.language,
        );
        if (!spoken.ok) {
          throw new Error("TTS playback failed");
        }
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Form critique failed";
      setFormError(message);
    } finally {
      setFormBusy(false);
    }
  }

  const setResult = coach?.kind === "set" ? (coach as CoachSetResult) : null;
  const doubtResult = coach?.kind === "doubt" ? (coach as CoachDoubtResult) : null;

  useEffect(() => {
    if (!coach) {
      setCoachReplyText(null);
      setCoachScriptRoman(true);
      return;
    }
    const base = coach.kind === "doubt" ? coach.answer : coach.coachCue;
    setCoachReplyText(base);
    setCoachScriptRoman(player.language === "en-IN");
  }, [coach]);

  async function autoDetectLanguage() {
    const sample = draft.trim() || transcript.trim();
    if (!sample) {
      setError("Type a line or speak a set first, then tap Auto-Detect.");
      return;
    }
    setLidBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/sarvam/lid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: sample }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as {
        language_code: string;
        script_code: string;
      };
      if (isLanguageCode(data.language_code)) {
        updateLanguage(data.language_code);
        onAnnounce?.(`Language auto-set to ${data.language_code} (${data.script_code}).`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Language detection failed");
    } finally {
      setLidBusy(false);
    }
  }

  async function toggleCoachScript() {
    const base = coachReplyText ?? (coach ? (coach.kind === "doubt" ? coach.answer : coach.coachCue) : "");
    if (!base.trim()) return;
    if (!TRANSLITERATE_LANGUAGES.includes(player.language)) return;

    setScriptBusy(true);
    setError(null);
    try {
      const lang = player.language;
      const target = coachScriptRoman ? (lang === "en-IN" ? "hi-IN" : lang) : "en-IN";
      const source = coachScriptRoman ? "en-IN" : lang === "en-IN" ? "hi-IN" : lang;
      const response = await fetch("/api/sarvam/transliterate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: base,
          source_language_code: source,
          target_language_code: target,
        }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { transliterated_text: string };
      setCoachReplyText(data.transliterated_text);
      setCoachScriptRoman((value) => !value);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Transliteration failed");
    } finally {
      setScriptBusy(false);
    }
  }
  const loggedSets = setResult ? setResult.questDelta || setResult.sets || 1 : 0;
  const tutorialMove: TutorialMove =
    tutorialMovePick ?? moveForNode(selectedNode.id, selectedNode.track);

  useEffect(() => {
    function onToggleMic() {
      if (view === "dashboard") {
        void toggleRecording();
      }
    }
    function onEscape() {
      setShowQuickSetup(false);
    }
    window.addEventListener("repquest:toggle-mic", onToggleMic);
    window.addEventListener("repquest:escape", onEscape);
    return () => {
      window.removeEventListener("repquest:toggle-mic", onToggleMic);
      window.removeEventListener("repquest:escape", onEscape);
    };
  });

  async function translateSelectedNode() {
    if (player.language === "en-IN") {
      setTranslatedCues(null);
      return;
    }
    const cacheKey = `${selectedNode.id}:${player.language}`;
    if (translationCache.current[cacheKey]) {
      setTranslatedCues(translationCache.current[cacheKey]);
      return;
    }
    const input = [
      ...selectedNode.formCues,
      ...selectedNode.commonMistakes,
      selectedNode.regression,
      mobilityFor(selectedNode),
    ].join("\n");
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventType: "translation_used",
        metadata: { nodeId: selectedNode.id, language: player.language },
      }),
    });
    const response = await fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        input,
        target_language_code: player.language,
      }),
    });
    if (!response.ok) {
      setError(await readError(response));
      return;
    }
    const data = (await response.json()) as TranslateResponse;
    const lines = data.translatedText.split("\n").filter(Boolean);
    translationCache.current[cacheKey] = lines;
    setTranslatedCues(lines);
  }

  const comebackPrompt = useMemo(
    () =>
      getComebackPrompt({
        streak: player.streak,
        setsToday: setsTodayCount,
        freezeCount: journey?.profile.streakFreezes ?? (player.streakFreeze ? 1 : 0),
        goal: journey?.profile.goal,
        questNode,
      }),
    [
      journey?.profile.goal,
      journey?.profile.streakFreezes,
      player.streak,
      player.streakFreeze,
      questNode,
      setsTodayCount,
    ],
  );
  const freezeCount = journey?.profile.streakFreezes ?? (player.streakFreeze ? 1 : 0);
  const rankProgress = nextRankProgress(player.xp);
  const hasTrainingHistory =
    player.streak > 0 ||
    (journey?.journey.totalSessions ?? 0) > 0 ||
    (journey?.recentLogs?.length ?? 0) > 0;
  const showComebackBanner =
    view === "dashboard" && comebackPrompt.kind !== "protected" && hasTrainingHistory;
  const unlockedNextSkill =
    questNode.nextNodeId && player.masteredNodeIds.includes(questNode.nextNodeId)
      ? getNode(questNode.nextNodeId)?.name
      : null;

  return (
    <div className="min-h-screen bg-[#111110]">
      <header className="sticky top-0 z-20 border-b border-white/[0.08] bg-[#111110]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#ea580c] text-xs font-black text-white">
              RQ
            </div>
            <div className="min-w-0">
              <p className="truncate font-[family-name:var(--font-bebas)] text-xl leading-none tracking-wide text-[#f5f4f0]">
                RepQuest
              </p>
              <p className="hidden text-[10px] uppercase tracking-[0.18em] text-[#9b9993] md:block">
                Calisthenics training
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {onOpenSarvamLab ? (
              <button type="button" onClick={onOpenSarvamLab} className={SARVAM_LAB_BUTTON_CLASS}>
                <SlidersIcon size={14} />
                Tools
              </button>
            ) : null}
            <select
              aria-label="Language"
              value={player.language}
              onChange={(event) => updateLanguage(event.target.value as LanguageCode)}
              className="min-h-[44px] max-w-[5.5rem] rounded-lg border border-white/10 bg-[#191918] px-2 text-xs font-semibold text-[#f5f4f0] outline-none focus:border-[#ea580c]/60 focus-visible:ring-2 focus-visible:ring-[#ea580c]/40 md:max-w-none md:px-3 md:text-sm"
            >
              {LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.nativeLabel}
                </option>
              ))}
            </select>
          </div>
        </div>
        {view === "dashboard" ? (
          <div className="mx-auto grid max-w-7xl grid-cols-3 gap-2 border-t border-white/[0.08] px-4 py-2.5 tabular-nums">
            <OverviewStatTile
              icon={<FlameIcon size={16} className="text-[#ea580c]" />}
              label="Streak"
              value={`${player.streak}d`}
              hint={
                <span className="inline-flex items-center gap-0.5 text-[10px] text-[#9b9993]">
                  <ShieldIcon size={12} />
                  {freezeCount}
                </span>
              }
            />
            <OverviewStatTile
              icon={<CheckCircleIcon size={16} className="text-[#9b9993]" />}
              label="Today"
              value={String(setsTodayCount)}
              hint={pluralUnit(setsTodayCount, "set")}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <TrophyIcon size={16} className="shrink-0 text-[#ea580c]" />
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">
                  Rank
                </p>
              </div>
              <p className="mt-0.5 text-sm font-semibold leading-snug text-[#f5f4f0]">{rankTitle(level)}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-xl bg-[#ea580c] transition-[width] duration-500"
                  style={{ width: `${(xpBar.current / xpBar.needed) * 100}%` }}
                />
              </div>
              <p className="mt-0.5 text-[10px] leading-snug text-[#9b9993]">{rankProgress.label}</p>
            </div>
          </div>
        ) : null}
      </header>

      <nav className={`mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pt-2 ${hideNav ? "hidden" : ""}`}>
        {(
          [
            ["dashboard", "Home"],
            ["plan", "Plan"],
            ["form", "Form"],
            ["tree", "Skills"],
            ["progress", "Profile"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              if (id === "form") {
                navigateTo(preferFormHubLive() ? "form" : "tutorial");
                return;
              }
              if (id === "plan") {
                onChangeView?.("plan");
                return;
              }
              navigateTo(id as "dashboard" | "form" | "tree" | "progress" | "tutorial");
            }}
            className={`min-h-[44px] rounded-full px-4 py-2 text-sm font-semibold ${
              view === id || (id === "form" && view === "tutorial")
                ? "bg-[#ea580c] text-white"
                : "border border-white/10 bg-white/5"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-3 md:gap-5 md:py-4">
        <section className="rq-card hidden flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-2 text-sm md:flex md:py-1">
          <div className="hidden flex-wrap gap-2 md:flex">
            {RANK_LADDER.map((rank) => (
              <span
                key={rank}
                className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                  rankTitle(level) === rank ? "bg-[#ea580c] text-white" : "bg-white/10 text-[#9b9993]"
                }`}
              >
                {rank}
              </span>
            ))}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={player.streakFreeze}
            aria-label="Streak freeze"
            onClick={() => {
              const enabled = !player.streakFreeze;
              setPlayer((current) => ({ ...current, streakFreeze: enabled }));
              void fetch("/api/onboarding", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  streakFreezes: enabled ? 1 : 0,
                  onboardingCompleted: journey?.profile.onboardingCompleted ?? false,
                }),
              })
                .then((response) => (response.ok ? response.json() : null))
                .then((data: AthleteSnapshot | null) => {
                  if (data) setJourney(data);
                });
            }}
            className="flex min-h-[44px] items-center gap-2 text-xs text-[#9b9993]"
          >
            <span
              className={`relative h-6 w-11 rounded-full transition ${
                player.streakFreeze ? "bg-[#ea580c]" : "bg-white/15"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#111110] shadow transition ${
                  player.streakFreeze ? "left-5" : "left-0.5"
                }`}
              />
            </span>
            Streak freeze
          </button>
          <p className="text-xs text-[#9b9993]">
            PR log · {player.loggedSets[0] ? `${player.loggedSets[0].exercise} ${player.loggedSets[0].reps || player.loggedSets[0].holdSeconds}` : "No sets yet"}
          </p>
          <button
            type="button"
            onClick={() =>
              releasePlan.status !== "off"
                ? onChangeView?.("plan")
                : !onboardingCompleted
                ? onOpenPlanBuilder?.()
                : setShowQuickSetup(true)
            }
            className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              !onboardingCompleted
                ? "border border-[#ea580c] bg-[#ea580c]/15 text-[#fdba74]"
                : "border border-[#ea580c]/40 text-[#ea580c]"
            }`}
          >
            {!onboardingCompleted && releasePlan.status === "off" ? (
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-xl bg-[#ea580c] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-xl bg-[#ea580c]" />
              </span>
            ) : null}
            {releasePlan.status !== "off" ? "View plan" : !onboardingCompleted ? "Build plan" : "Goal & Plan"}
          </button>
        </section>
        {profileToast ? (
          <div className="mb-2 rounded-2xl border border-[#ea580c]/30 bg-[#ea580c]/10 px-4 py-2 text-sm text-[#fdba74]">
            {profileToast}
          </div>
        ) : null}
        {showComebackBanner ? (
          <div className="rq-card rounded-2xl border border-[#ea580c]/25 bg-[#ea580c]/10 px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#ea580c]">
              {comebackPrompt.title}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#fdba74]">{comebackPrompt.message}</p>
            {comebackPrompt.rescueAction ? (
              <button
                type="button"
                className="mt-3 min-h-[44px] rounded-xl bg-[#ea580c] px-4 text-sm font-bold text-white"
                onClick={() =>
                  void persistManualSet({
                    exerciseId: comebackPrompt.rescueAction!.exerciseId,
                    exerciseName: comebackPrompt.rescueAction!.exerciseName,
                    reps: comebackPrompt.rescueAction!.reps,
                    holdSeconds: comebackPrompt.rescueAction!.holdSeconds,
                  })
                }
              >
                {comebackPrompt.actionLabel ?? "Log rescue set"}
              </button>
            ) : null}
          </div>
        ) : null}
        {view === "dashboard" && releasePlan.status !== "off" ? (
          <ReleaseTodayCard
            languageCode={player.language}
            onStartWorkout={onStartWorkout}
            onOpenPlan={onChangeView ? () => onChangeView("plan") : undefined}
            todayLogs={journey?.todaySets ?? []}
          />
        ) : null}
        {view === "dashboard" && showPreOnboardingHero ? (
          <HomePreOnboardingHero
            onOpenPlanBuilder={(focus) => onOpenPlanBuilder?.(focus)}
            onTrySampleWorkout={() => onTrySampleWorkout?.()}
          />
        ) : null}
        {view === "dashboard" && releasePlan.status === "off" && onboardingCompleted ? (
          <TodaysSessionCard
            questSets={questSets}
            unlockedSkillLabel={unlockedNextSkill}
            questTarget={questTarget}
            adaptiveQuest={adaptiveQuest}
            beatLast={beatLastQuest}
            onQuickLog={(payload) => void persistManualSet(payload)}
            onOpenVoiceSpotter={openVoiceSpotter}
            onboardingCompleted={onboardingCompleted}
            showSecondaryGoalChip={onboardingCompleted}
            onOpenGoalSetup={() => setShowQuickSetup(true)}
            languageCode={player.language}
            coachPersona={journey?.userProfile?.coachPersona ?? "encouraging"}
            onStartRecovery={onStartWorkout}
            onRecoveryQuickComplete={async (group: SoreMuscleGroup) => {
              await saveUserProfile({ action: "completeRecovery", soreGroup: group });
            }}
            onAnnounce={onAnnounce}
            onOpenExcuseDestroyer={() => setExcuseDestroyerOpen(true)}
            dayOnePlan={dayOnePlan}
            showDayOneHero={showDayOneHero}
            onStartDayOne={onStartWorkout}
            onSeeExerciseForm={(exercise) => {
              const node = skillNodeForExercise(exercise.exerciseId, exercise.name);
              if (!node) return;
              setSelectedNodeId(node.id);
              setTutorialMovePick(moveForNode(node.id, node.track));
              navigateTo("tutorial");
              commitScreen({ rqTab: "tutorial", rqSkillNode: node.id });
            }}
          />
        ) : null}

        <ExcuseDestroyerSheet
          open={excuseDestroyerOpen}
          onClose={() => setExcuseDestroyerOpen(false)}
          languageCode={player.language}
          coachPersona={journey?.userProfile?.coachPersona ?? "encouraging"}
          onStartMicroQuest={(session) => {
            setExcuseDestroyerOpen(false);
            onStartWorkout?.(session);
          }}
        />

        {sarvamConfigured === false ? (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            Sarvam API key is missing on the server. Add `SARVAM_API_KEY` to `.env.local` and restart `npm run dev`.
          </div>
        ) : null}

        {view === "form" || view === "tutorial" ? (
          <section className="space-y-3">
            <FormHubSegment mode={formHubMode} onChange={switchFormHub} />
            {view === "tutorial" ? (
          <div className="rq-card overflow-x-hidden rounded-2xl p-4 md:p-5">
            <h2 className="font-[family-name:var(--font-bebas)] text-4xl">
              {CORE_TUTORIAL_MOVES.find((item) => item.id === tutorialMove)?.label ?? selectedNode.name}
            </h2>
            <div className="rq-pill-scroll mt-3 pr-6">
              {CORE_TUTORIAL_MOVES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTutorialMovePick(item.id)}
                  className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                    tutorialMove === item.id
                      ? "bg-[#ea580c] text-white"
                      : "border border-white/15 bg-white/5 text-[#fdba74]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Exercise3DViewerLazy
              move={tutorialMove}
              proxyReference={isProxiedTutorialRig(selectedNode.id, tutorialMove)}
              onOpenFormChecker={(exerciseId) => {
                openFormChecker(exerciseId as FormMovementId);
              }}
            />
          </div>
            ) : (
          <FormCheckerLazy
            busy={formBusy}
            critique={formCritique}
            critiqueLoading={formBusy}
            audioReady={Boolean(formAudioUrl)}
            playing={formPlaying}
            error={formError}
            tabActive={tabActive}
            initialMovement={formMovementPick ?? undefined}
            initialPanelMode={formPanelModePick ?? undefined}
            onReplay={replayFormAudio}
            onAnalyze={(telemetry, details) => {
              void fetch("/api/form-checks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  exerciseName: details.exercise,
                  formScore: details.formScore,
                  repsDetected: details.reps,
                  phase: details.phase,
                  telemetryJson: telemetry,
                }),
              });
              void runFormCoachLoop(`Form check telemetry: ${telemetry}`, {
                mode: "doubt",
                nodeId: selectedNode.id,
              });
            }}
            onLogSet={(reps, exercise, formScore) => {
              void fetch("/api/form-checks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  exerciseName: exercise,
                  formScore,
                  repsDetected: reps,
                  phase: "TOP",
                  telemetryJson: `${exercise} form score ${formScore}`,
                }),
              });
              void runFormCoachLoop(
                `Completed ${reps} ${exercise} reps with form score ${formScore}`,
                {
                  mode: "set",
                  nodeId: selectedNode.id,
                  source: "form_checker",
                },
              );
            }}
            onLogVerifiedSet={(result) => {
              void persistVerifiedVideoSet(result);
            }}
            onVerifiedCoach={(result) => {
              const faultLine =
                result.faults.length > 0 ? result.faults.join("; ") : "No major faults flagged.";
              void runFormCoachLoop(
                `Video verified breakdown: ${result.reps} ${result.exercise}, form ${result.avgFormScore}%. ${faultLine}`,
                { mode: "doubt", nodeId: selectedNode.id },
              );
            }}
          />
            )}
          </section>
        ) : null}

        {view === "progress" ? (
          <>
            <header className="px-0.5">
              <h1 className="font-[family-name:var(--font-bebas)] text-4xl leading-none text-[#F8FAFC]">
                Profile
              </h1>
              <p className="mt-1 text-sm text-[#9b9993]">Your athlete card, progress, and leaderboard.</p>
            </header>
          <ProgressJourneyLazy
            snapshot={journey}
            language={player.language}
            onPreviewCoachCall={onPreviewCoachCall}
            onStartTodayWorkout={startTodayPlanWorkout}
            onEditSetup={() => setShowQuickSetup(true)}
            onDeleteLog={(logId) => {
              void fetch(`/api/logs/${encodeURIComponent(logId)}`, { method: "DELETE" })
                .then((response) => (response.ok ? response.json() : null))
                .then((data: { state: AthleteSnapshot } | null) => {
                  if (!data?.state) return;
                  setJourney(data.state);
                  setPlayer(data.state.player);
                  onAnnounce?.("Set deleted. XP, streak, and PRs were recalculated.");
                });
            }}
          />
          </>
        ) : null}

        {view === "dashboard" ? (
        <div className="flex flex-col gap-2">
          <DailyCheckInCard
            todayKind={journey?.dailyCheckIn?.today?.kind ?? null}
            restDaysRemaining={journey?.dailyCheckIn?.restDaysRemaining ?? 2}
            restDayCap={journey?.dailyCheckIn?.restDayCap ?? 2}
            busy={quickSetupSaving}
            onCheckIn={async (kind) => {
              setQuickSetupSaving(true);
              try {
                const response = await fetch("/api/profile", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "checkIn", kind }),
                });
                const data = (await response.json()) as {
                  error?: string;
                  state?: AthleteSnapshot;
                };
                if (!response.ok) {
                  onAnnounce?.(data.error ?? "Could not save today's check-in.");
                  return;
                }
                if (data.state?.player) {
                  seedAthleteStateCache(data.state);
                  setJourney(data.state);
                  setPlayer(data.state.player);
                }
              } finally {
                setQuickSetupSaving(false);
              }
            }}
          />
          <DailyChallengeCard
            completedDate={journey?.userProfile?.dailyChallengeCompletedDate ?? null}
            busy={quickSetupSaving}
            onComplete={async () => {
              const data = (await saveUserProfile({ action: "completeDailyChallenge" })) as
                | { alreadyCompleted?: boolean }
                | null;
              return { alreadyCompleted: Boolean(data?.alreadyCompleted) };
            }}
          />
          <HomeWeekConsistencyStrip snapshot={journey} />
          <HomeLeaderboardCard />
          <HomeSkillMilestoneCard
            entry={skillMilestoneEntry}
            onOpenSkillWeb={() => navigateTo("tree")}
          />
          <article className="rq-card rounded-2xl p-4 md:p-3">
            <details ref={logAnotherDetailsRef} className="group">
              <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-2 marker:content-none">
                <span className="text-sm font-semibold text-[#f5f4f0]">Log another way</span>
                <span className="text-xs font-medium text-[#ea580c] group-open:hidden">Show</span>
                <span className="hidden text-xs font-medium text-[#9b9993] group-open:inline">Hide</span>
              </summary>
              <div className="mt-3 border-t border-white/[0.06] pt-3">
            <div className="mb-3 flex flex-col gap-2 md:mb-2 md:flex-row md:flex-wrap md:items-end md:justify-between">
              <div className="min-w-0">
                <p className="text-sm text-[#9b9993]">Voice log, manual entry, or cloned coach voice</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[#9b9993]">
                  <span className="h-1.5 w-1.5 rounded-xl bg-[#ea580c]" aria-hidden />
                  Ready
                </span>
                <CoachPersonaPills
                  persona={journey?.userProfile?.coachPersona ?? "encouraging"}
                  onChange={(next) =>
                    void saveUserProfile(
                      { coachPersona: next },
                      `Coach vibe: ${COACH_PERSONA_LABELS[next]}`,
                    )
                  }
                />
                <ClonedVoiceToggle onCloneClick={() => onOpenSarvamLab?.()} />
              </div>
            </div>

            <div className={`flex flex-col items-center gap-1 rounded-2xl border border-white/5 bg-black/20 px-4 ${coach ? "py-1" : "py-2"}`}>
              <button
                type="button"
                onClick={() => void toggleRecording()}
                disabled={busy && !recording}
                className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full transition focus-visible:ring-2 focus-visible:ring-[#ea580c]/40 ${coach ? "h-12 w-12" : "h-14 w-14"} ${
                  recording
                    ? "rq-mic-live bg-red-500 text-white"
                    : "rq-btn-primary hover:scale-[1.02]"
                }`}
                aria-label={recording ? "Stop recording" : "Tap to speak"}
              >
                {recording ? <StopIcon size={22} /> : <MicIcon size={coach ? 20 : 24} />}
              </button>
              <p className="text-sm text-[#9b9993]">
                {recording ? "Listening… tap to send the set" : "Tap to Speak"}
              </p>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setManualOpen((value) => !value)}
                className="min-h-[40px] rounded-full border border-white/15 px-3 py-2 text-xs font-semibold focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                Manual set
              </button>
              {QUICK_SETS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={busy}
                  onClick={() => void runCoachLoop(chip, { skipStt: true, mode: "set" })}
                  className="rounded-full border border-[#ea580c]/25 bg-[#ea580c]/10 px-3 py-2 text-left text-xs text-[#fdba74] transition hover:bg-[#ea580c]/20 disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="mt-2">
              {manualOpen ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <select
                    value={manualExercise}
                    onChange={(event) => setManualExercise(event.target.value)}
                    className="min-h-[44px] rounded-xl border border-white/10 bg-[#191918] px-2 py-1 text-xs"
                    aria-label="Manual exercise"
                  >
                    {MANUAL_EXERCISES.map((exercise) => (
                      <option key={exercise.id} value={exercise.id}>
                        {exercise.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setManualReps((value) => Math.max(1, value - 1))}
                    className="min-h-[44px] min-w-[44px] rounded-full border border-white/15 focus-visible:ring-2 focus-visible:ring-emerald-400"
                    aria-label="Decrease reps"
                  >
                    −
                  </button>
                  <span className="min-w-8 text-center text-sm">{manualReps}</span>
                  <button
                    type="button"
                    onClick={() => setManualReps((value) => value + 1)}
                    className="min-h-[44px] min-w-[44px] rounded-full border border-white/15 focus-visible:ring-2 focus-visible:ring-emerald-400"
                    aria-label="Increase reps"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const exercise = MANUAL_EXERCISES.find((item) => item.id === manualExercise);
                      if (!exercise) return;
                      void persistManualSet({
                        exerciseId: exercise.id,
                        exerciseName: exercise.name,
                        reps: exercise.hold ? 0 : manualReps,
                        holdSeconds: exercise.hold ? manualReps : null,
                      });
                    }}
                    className="min-h-[44px] rounded-xl bg-[#ea580c] px-3 py-1 text-xs font-bold text-white focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    Log
                  </button>
                </div>
              ) : null}
            </div>

            <form
              className="mt-2 flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                if (draft.trim()) {
                  void runCoachLoop(draft.trim(), { skipStt: true, mode: "auto" });
                }
              }}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <label htmlFor="coach-log-draft" className="sr-only">
                  Type a set to log
                </label>
                <input
                  id="coach-log-draft"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder='Type a set: "aaj 8 pull ups kiye…"'
                  className="min-h-[44px] flex-1 rounded-2xl border border-white/10 bg-[#191918] px-4 py-2 text-base outline-none focus:border-[#ea580c]"
                />
                <button
                  type="button"
                  disabled={lidBusy}
                  onClick={() => void autoDetectLanguage()}
                  className="min-h-[44px] shrink-0 rounded-full border border-[#ea580c]/40 bg-[#ea580c]/10 px-3 text-xs font-bold text-[#fdba74] focus-visible:ring-2 focus-visible:ring-[#ea580c]/50 disabled:opacity-50"
                >
                  {lidBusy ? "Detecting…" : "Auto-Detect"}
                </button>
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="min-h-[44px] w-full whitespace-nowrap rounded-2xl bg-[#ea580c] px-4 py-2 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50 sm:w-auto"
                >
                  {busy ? "Thinking…" : "Log set"}
                </button>
              </div>
            </form>
              </div>
            </details>
            {busy && !coach ? (
              <div className="mt-3">
                <CoachThinkingIndicator />
              </div>
            ) : null}
            {error ? (
              <p className="mt-3 rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {error}
              </p>
            ) : null}
            {coach ? (
              <div className="mt-3 rounded-2xl border border-white/10 bg-[#191918] px-4 py-2 text-sm leading-6 text-[#f5f4f0]">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#ea580c]">Coach reply</p>
                  {coachMirrorLabel ? (
                    <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-medium text-[#9b9993]">
                      {coachMirrorLabel}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1">{coachReplyText ?? (doubtResult?.answer ?? coach.coachCue)}</p>
              </div>
            ) : null}
          </article>
        </div>
        ) : null}

        {view === "tree" ? (
        <section className="rq-card rounded-2xl p-5 md:p-6">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="font-[family-name:var(--font-bebas)] text-4xl leading-none text-[#F8FAFC]">
                Skills
              </h2>
              <p className="mt-1 text-sm text-[#9b9993]">Tap a node to practice, verify, or log sets.</p>
            </div>
            {roadmapSubView === "list" ? (
              <div className="flex flex-wrap gap-2">
                {TRACKS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTrack(item.id);
                      const nodeId = SKILL_TREE_CURRENT[item.id];
                      setSelectedNodeId(nodeId);
                      const web = SKILL_WEB_NODES.find((entry) => entry.skillId === nodeId);
                      if (web) setSkillsWebNode(web.id);
                    }}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      track === item.id
                        ? "bg-[#ea580c] text-white"
                        : "border border-white/10 bg-white/5 text-[#c5d0e0]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <SkillRoadmapPanelLazy
              entries={roadmapEntries}
              logs={progressLogSlices}
              masteredNodeIds={player.masteredNodeIds}
              selectedNodeId={selectedNodeId}
              onSelectNode={(nodeId) => {
                setSelectedNodeId(nodeId);
                commitScreen({
                  rqTab: "tree",
                  rqSkillsMode: roadmapSubView,
                  rqSkillsWebNode: skillsWebNode,
                  rqSkillNode: nodeId,
                });
              }}
              viewMode={roadmapSubView}
              webNodeId={skillsWebNode}
              onWebNodeSelect={(webId, skillId, options) => {
                setSkillsWebNode(webId);
                if (skillId) setSelectedNodeId(skillId);
                if (options?.recordHistory === false) return;
                commitScreen({
                  rqTab: "tree",
                  rqSkillsMode: "web",
                  rqSkillsWebNode: webId,
                  rqSkillNode: skillId ?? selectedNodeId,
                });
              }}
              onViewModeChange={(mode) => {
                setRoadmapSubView(mode);
                commitScreen({
                  rqTab: "tree",
                  rqSkillsMode: mode,
                  rqSkillsWebNode: skillsWebNode,
                  rqSkillNode: selectedNodeId,
                });
              }}
              onPractice3D={handleRoadmapPractice3D}
              onVerifyVideo={handleRoadmapVerifyVideo}
              onAskCoach={handleRoadmapAskCoach}
              bodyMetrics={{
                heightCm: journey?.userProfile?.heightCm ?? null,
                weightKg: journey?.userProfile?.weightKg ?? null,
              }}
              onQuickLogSet={persistManualSet}
              onBossSet={handleRoadmapBossSet}
            />

            <div className="mt-5 rounded-2xl border border-white/8 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">Exercise Library</p>
              <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-3">
                <input
                  value={libraryQuery}
                  onChange={(event) => {
                    setLibraryQuery(event.target.value);
                    setLibraryShowAll(false);
                  }}
                  aria-label="Search exercise name or muscle"
                  placeholder="Search exercise or muscle"
                  className="col-span-2 min-h-[44px] rounded-2xl border border-white/10 bg-[#191918] px-3 py-2 text-sm md:col-span-1"
                />
                <select
                  value={libraryMuscle}
                  onChange={(event) => {
                    setLibraryMuscle(event.target.value);
                    setLibraryShowAll(false);
                  }}
                  aria-label="Filter by muscle group"
                  className="min-h-[44px] rounded-2xl border border-white/10 bg-[#191918] px-3 py-2 text-sm"
                >
                  <option value="">Any muscle</option>
                  {LIBRARY_MUSCLES.map((muscle) => (
                    <option key={muscle} value={muscle}>
                      {muscle.replace(/w/g, (char) => char.toUpperCase())}
                    </option>
                  ))}
                </select>
                <select
                  value={libraryLevel}
                  onChange={(event) => {
                    setLibraryLevel(event.target.value);
                    setLibraryShowAll(false);
                  }}
                  aria-label="Filter by difficulty level"
                  className="min-h-[44px] rounded-2xl border border-white/10 bg-[#191918] px-3 py-2 text-sm"
                >
                  <option value="">Any level</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
              <div className="mt-3 grid max-h-56 gap-2 overflow-auto overscroll-contain md:grid-cols-2">
                {libraryVisibleHits.length === 0 &&
                (libraryQuery.trim() || libraryMuscle.trim()) ? (
                  <p className="col-span-full rounded-2xl border border-white/10 bg-white/5 px-3 py-4 text-sm text-[#9b9993]">
                    No exercises match that search. Try a shorthand like hspu, lsit, or pushup.
                  </p>
                ) : null}
                {libraryVisibleHits.map((exercise) => (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => setLibraryPick(exercise)}
                    className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-left text-sm"
                  >
                    <span className="font-semibold">{exercise.name}</span>
                    <span className="block text-xs text-[#9b9993]">
                      {exercise.level} · {exercise.primaryMuscles.join(", ")}
                    </span>
                  </button>
                ))}
              </div>
              {libraryHits.length > 8 &&
              !libraryShowAll &&
              !libraryQuery.trim() &&
              !libraryMuscle.trim() ? (
                <button
                  type="button"
                  onClick={() => setLibraryShowAll(true)}
                  className="mt-2 min-h-[44px] rounded-full border border-white/15 px-4 text-xs font-semibold text-[#ea580c]"
                >
                  Show all ({libraryHits.length})
                </button>
              ) : null}
              {libraryPick ? (
                <div className="mt-3 rounded-2xl bg-white/5 p-3 text-sm leading-6">
                  <p className="font-semibold">{libraryPick.name}</p>
                  <p className="text-[#c5d0e0]">{libraryPick.instructions.slice(0, 3).join(" ")}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-full border border-[#ea580c]/40 px-3 py-1 text-xs text-[#ea580c]"
                      onClick={() => {
                        setSelectedNodeId(selectedNode.id);
                        void fetch("/api/translate", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            input: libraryPick.instructions.join(" ").slice(0, 900),
                            target_language_code: player.language === "en-IN" ? "hi-IN" : player.language,
                          }),
                        })
                          .then((response) => response.json())
                          .then((data: TranslateResponse) => setTranslatedCues([data.translatedText]));
                      }}
                    >
                      Translate instructions
                    </button>
                    <button
                      type="button"
                      className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#111110]"
                      onClick={() =>
                        void runCoachLoop(
                          `Give a regression and form fix for ${libraryPick.name}. ${libraryPick.instructions[0] ?? ""}`,
                          { skipStt: true, mode: "doubt" },
                        )
                      }
                    >
                      Ask AI Coach
                    </button>
                    {libraryExerciseTutorial ? (
                      <button
                        type="button"
                        className="rounded-xl bg-[#ea580c] px-3 py-1 text-xs font-bold text-white"
                        onClick={() => setLibraryTutorialOpen(libraryExerciseTutorial)}
                      >
                        Watch tutorial
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            <NodeDetail
              node={selectedNode}
              doubt={doubt}
              busy={busy}
              translatedCues={translatedCues}
              ragNodeIds={coach?.ragNodeIds ?? []}
              onDoubtChange={setDoubt}
              onTranslate={() => void translateSelectedNode()}
              onAsk={() => {
                if (doubt.trim()) {
                  void runCoachLoop(doubt.trim(), {
                    skipStt: true,
                    mode: "doubt",
                    nodeId: selectedNode.id,
                  });
                }
              }}
            />
          </div>
        </section>
        ) : null}

        {view === "tree" ? (
          <div id="skill-doubt-solver">
            <DoubtSolverPanel language={player.language} initialQuestion={doubtCoachSeed} />
          </div>
        ) : null}
      </main>

      {libraryTutorialOpen ? (
        <TutorialVideoModal
          tutorial={libraryTutorialOpen}
          onClose={() => setLibraryTutorialOpen(null)}
        />
      ) : null}

      {showQuickSetup ? (
        <QuickSetupModalLazy
          language={player.language}
          saving={quickSetupSaving}
          initial={{
            goal: journey?.userProfile?.goal,
            coachPersona: journey?.userProfile?.coachPersona,
            equipment: journey?.userProfile?.equipment,
            language: journey?.userProfile?.language ?? player.language,
            adaptiveMode: journey?.userProfile?.adaptiveMode ?? "none",
            heightCm: journey?.userProfile?.heightCm ?? null,
            weightKg: journey?.userProfile?.weightKg ?? null,
          }}
          onSkip={() => setShowQuickSetup(false)}
          onSave={(input) => {
            void saveUserProfile(input, "2027 plan saved — coach vibe updated!").then(() => {
              setShowQuickSetup(false);
            });
          }}
        />
      ) : null}
    </div>
  );
}

function QuestRing({ progress }: { progress: number }) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;
  return (
    <svg width="88" height="88" viewBox="0 0 88 88" className="shrink-0">
      <circle cx="44" cy="44" r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
      <circle
        cx="44"
        cy="44"
        r={radius}
        stroke="#ea580c"
        strokeWidth="8"
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 44 44)"
      />
      <text x="44" y="49" textAnchor="middle" fill="#f5f4f0" fontSize="16" fontWeight="700">
        {progress}%
      </text>
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-3">
      <p className="text-xs text-[#9b9993]">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function NodeDetail({
  node,
  doubt,
  busy,
  translatedCues,
  ragNodeIds,
  onDoubtChange,
  onTranslate,
  onAsk,
}: {
  node: SkillNode;
  doubt: string;
  busy: boolean;
  translatedCues: string[] | null;
  ragNodeIds: string[];
  onDoubtChange: (value: string) => void;
  onTranslate: () => void;
  onAsk: () => void;
}) {
  return (
    <aside className="rounded-2xl border border-white/8 bg-black/20 p-5">
      <p className="text-xs uppercase tracking-[0.2em] text-[#ea580c]">{node.track}</p>
      <h3 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl">{node.name}</h3>
      <p className="mt-2 text-sm text-[#c5d0e0]">{node.unlockBenchmark}</p>
      <div className="mt-4 space-y-3 text-sm">
        <DetailList title="Form cues" items={node.formCues} />
        <DetailList title="Common mistakes" items={node.commonMistakes} />
        <p>
          <span className="text-[#9b9993]">Regression · </span>
          {node.regression}
        </p>
        <p>
          <span className="text-[#9b9993]">Mobility prep · </span>
          {mobilityFor(node)}
        </p>
      </div>
      <form
        className="mt-5 space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          onAsk();
        }}
      >
        <label htmlFor="skill-node-doubt" className="text-xs text-[#9b9993]">
          Ask RepQuest Coach
        </label>
        <textarea
          id="skill-node-doubt"
          value={doubt}
          onChange={(event) => onDoubtChange(event.target.value)}
          rows={3}
          placeholder="Why do my last pull-up reps turn into kips?"
          className="w-full rounded-2xl border border-white/10 bg-[#191918] px-3 py-2 text-sm outline-none focus:border-[#ea580c]"
        />
        <button
          type="submit"
          disabled={busy || !doubt.trim()}
          className="w-full rounded-2xl bg-white px-4 py-2 text-sm font-bold text-[#111110] disabled:opacity-50"
        >
          {busy ? "Thinking…" : "Ask AI Coach"}
        </button>
        {busy ? <CoachThinkingIndicator /> : null}
        <button
          type="button"
          onClick={onTranslate}
          disabled={busy}
          className="w-full rounded-2xl border border-[#ea580c]/40 px-4 py-2 text-sm font-semibold text-[#ea580c] disabled:opacity-50"
        >
          Translate cues
        </button>
        {translatedCues ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-[#d7e0ee]">
            {translatedCues.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        {ragNodeIds.length ? (
          <p className="text-xs text-[#9b9993]">
            Retrieved nodes ·{" "}
            {dedupeSourceLabelStrings(formatRagSourceLabels(ragNodeIds)).join(", ")}
          </p>
        ) : null}
      </form>
    </aside>
  );
}

function OverviewStatTile({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        {icon}
        <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-[#9b9993]">
          {label}
        </p>
      </div>
      <div className="mt-0.5 flex items-baseline gap-1">
        <p className="text-lg font-semibold text-[#f5f4f0]">{value}</p>
        {hint ? hint : null}
      </div>
    </div>
  );
}

function CoachPersonaPills({
  persona,
  onChange,
}: {
  persona: CoachPersona;
  onChange: (next: CoachPersona) => void;
}) {
  return (
    <div className="rq-pill-scroll max-w-[min(100%,20rem)]">
      {COACH_PERSONAS.map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onChange(id)}
          className={`min-h-[36px] shrink-0 rounded-full px-3 py-1.5 text-[10px] font-semibold ${
            persona === id
              ? "bg-[#ea580c] text-white"
              : "rq-btn-secondary border-0"
          }`}
        >
          {COACH_PERSONA_LABELS[id]}
        </button>
      ))}
    </div>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="mb-1 text-[#9b9993]">{title}</p>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

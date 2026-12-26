"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DoubtSolverPanel } from "@/components/DoubtSolverPanel";
import { FormChecker } from "@/components/FormChecker";
import type { VideoVerifyResult } from "@/components/VideoVerifyPanel";
import { DailyChallengeCard } from "@/components/DailyChallengeCard";
import { RecoveryModeCard } from "@/components/RecoveryModeCard";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { SoreMuscleGroup } from "@/lib/recovery";
import { QuickSetupModal } from "@/components/QuickSetupModal";
import { ProgressJourney } from "@/components/ProgressJourney";
import {
  COACH_PERSONA_LABELS,
  COACH_PERSONAS,
  type CoachPersona,
} from "@/lib/userProfile";
import { CORE_TUTORIAL_MOVES, moveForNode, type TutorialMove } from "@/components/TutorialViewer";
import type { FormMovementId } from "@/lib/pose";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { canonicalXpEarned, type AthleteGoal, type AthleteLevel, type SetSource } from "@/lib/retention";
import { nextBestAction, nextRankProgress } from "@/lib/habit";
import {
  CALISTHENICS_KB,
  TRACKS,
  getNode,
  mobilityFor,
} from "@/data/calisthenics-kb";
import {
  SKILL_TREE_CURRENT,
  getSkill,
  skillStatus,
  skillsForTrack,
} from "@/data/skill-tree";
import { searchLibrary } from "@/lib/rag";
import type { BodyweightExercise } from "@/lib/types";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";
import { formatRagSourceLabels } from "@/lib/rag";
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

const Exercise3DViewerLazy = dynamic(
  () => import("@/components/TutorialViewer").then((mod) => mod.Exercise3DViewer),
  { ssr: false },
);

type AppView = "dashboard" | "form" | "tutorial" | "tree" | "progress";

type StageState = "idle" | "active" | "done" | "error" | "skipped";

interface PipelineState {
  stt: StageState;
  coach: StageState;
  tts: StageState;
  sttMs?: number;
  coachMs?: number;
  ttsMs?: number;
  ttsModel?: string;
}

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

const IDLE_PIPELINE: PipelineState = {
  stt: "idle",
  coach: "idle",
  tts: "idle",
};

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
  "min-h-[44px] shrink-0 rounded-full border border-fuchsia-400/50 bg-fuchsia-400/10 px-3 py-1 text-xs font-bold text-fuchsia-100 shadow-[0_0_18px_rgba(217,70,239,0.22)] focus-visible:ring-2 focus-visible:ring-fuchsia-400";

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
}: {
  view?: AppView;
  hideNav?: boolean;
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
} = {}) {
  const [player, setPlayer] = useState<PlayerState>(DEFAULT_PLAYER);
  const [hydrated, setHydrated] = useState(false);
  const [sarvamConfigured, setSarvamConfigured] = useState<boolean | null>(null);
  const [track, setTrack] = useState<SkillTrack>("pull");
  const [selectedNodeId, setSelectedNodeId] = useState("pullup");
  const [draft, setDraft] = useState("");
  const [doubt, setDoubt] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [coach, setCoach] = useState<CoachResponse | null>(null);
  const [coachReplyText, setCoachReplyText] = useState<string | null>(null);
  const [coachScriptRoman, setCoachScriptRoman] = useState(true);
  const [lidBusy, setLidBusy] = useState(false);
  const [scriptBusy, setScriptBusy] = useState(false);
  const [pipeline, setPipeline] = useState<PipelineState>(IDLE_PIPELINE);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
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
  const setJourney = useCallback((next: AthleteSnapshot | null) => {
    setJourneyState(next);
    if (next) onSnapshotRef.current?.(next);
  }, []);
  const [showQuickSetup, setShowQuickSetup] = useState(false);
  const [quickSetupSaving, setQuickSetupSaving] = useState(false);
  const [profileToast, setProfileToast] = useState<string | null>(null);
  const [tutorialMovePick, setTutorialMovePick] = useState<TutorialMove | null>(null);
  const [localFormMovementPick, setLocalFormMovementPick] = useState<FormMovementId | null>(null);
  const formMovementPick = controlledFormMovementPick ?? localFormMovementPick;
  const openFormChecker = useCallback(
    (movement: FormMovementId) => {
      if (onFormMovementPick) onFormMovementPick(movement);
      else setLocalFormMovementPick(movement);
      navigateTo("form");
    },
    [navigateTo, onFormMovementPick],
  );
  const [translatedCues, setTranslatedCues] = useState<string[] | null>(null);
  const translationCache = useRef<Record<string, string[]>>({});

  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const formAudioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);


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
    fetch("/api/state")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: AthleteSnapshot | null) => {
        if (!cancelled && data?.player) {
          setJourney(data);
          setPlayer(data.player);
        }
      })
      .catch(() => undefined);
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
  }, [setJourney]);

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
    if (hydrated) {
      savePlayer(player);
    }
  }, [player, hydrated]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((trackItem) => trackItem.stop());
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
      if (formAudioUrl) {
        URL.revokeObjectURL(formAudioUrl);
      }
    };
  }, [audioUrl, formAudioUrl]);

  const level = levelFromXp(player.xp);
  const xpBar = xpIntoLevel(player.xp);
  const questNode = getNode(player.currentNodeByTrack.pull) ?? CALISTHENICS_KB[2];
  const questSets = journey
    ? journey.todaySets.reduce((sum, log) => sum + log.sets, 0)
    : player.loggedSets
        .filter((entry) => entry.at.slice(0, 10) === todayStamp())
        .reduce((sum, entry) => sum + entry.sets, 0);
  const questTarget = Math.max(1, journey?.profile.dailyTargetSets ?? 3);
  const questProgress = Math.min(100, Math.round((questSets / questTarget) * 100));
  const nextUnlock = questNode.nextNodeId
    ? getNode(questNode.nextNodeId)?.name
    : "Track complete";
  const selectedNode = getSkill(selectedNodeId) ?? getNode(selectedNodeId) ?? questNode;
  const trackNodes = useMemo(() => skillsForTrack(track), [track]);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [libraryMuscle, setLibraryMuscle] = useState("");
  const [libraryLevel, setLibraryLevel] = useState("");
  const [libraryPick, setLibraryPick] = useState<BodyweightExercise | null>(null);
  const libraryHits = useMemo(
    () => searchLibrary(libraryQuery, libraryMuscle, libraryLevel),
    [libraryQuery, libraryMuscle, libraryLevel],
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

      const ttsResponse = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: coachData.coachCue,
          language_code: player.language,
        }),
      });
      if (!ttsResponse.ok) {
        throw new Error(await readError(ttsResponse));
      }
      const ttsData = (await ttsResponse.json()) as TtsResponse;
      setPipeline((current) => ({
        ...current,
        tts: "done",
        ttsMs: ttsData.latencyMs,
        ttsModel: ttsData.modelUsed,
      }));
      await playBase64(ttsData.audioBase64);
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
      const ttsResponse = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: coachData.coachCue,
          language_code: player.language,
        }),
      });
      if (!ttsResponse.ok) {
        throw new Error(await readError(ttsResponse));
      }
      const ttsData = (await ttsResponse.json()) as TtsResponse;
      await playFormBase64(ttsData.audioBase64);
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

  return (
    <div className="rq-grid min-h-screen">
      <header className="sticky top-0 z-20 border-b border-white/5 bg-[#090c12]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-1 md:gap-1 md:py-1 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-[#b8ff2c] text-base font-black text-[#090c12] shadow-[0_0_24px_rgba(184,255,44,0.35)] md:h-9 md:w-9 md:text-base">
              RQ
            </div>
            <div>
              <p className="font-[family-name:var(--font-bebas)] text-2xl leading-none tracking-wide md:text-2xl">
                RepQuest
              </p>
              <p className="hidden text-xs uppercase tracking-[0.22em] text-[#93a0b5] md:block">
                Duolingo for calisthenics
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">
              {rankTitle(level)} · Lv. {level}
            </span>
            <span className="rounded-full border border-orange-400/30 bg-orange-400/10 px-3 py-1 text-xs font-semibold text-orange-200">
              🔥 {player.streak} Day
            </span>
            <span className="rounded-full border border-sky-400/30 bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-100">
              🛡️ {journey?.profile.streakFreezes ?? (player.streakFreeze ? 1 : 0)} Freeze
            </span>
            <div className="min-w-[180px] rounded-full border border-white/10 bg-white/5 px-3 py-2">
              <div className="mb-1 flex justify-between text-[10px] uppercase tracking-wider text-[#93a0b5]">
                <span>{nextRankProgress(player.xp).label}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-[#b8ff2c] transition-all duration-500"
                  style={{ width: `${(xpBar.current / xpBar.needed) * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex w-full flex-nowrap items-stretch gap-2 sm:flex-wrap sm:items-center">
            {onOpenSarvamLab ? (
              <button
                type="button"
                onClick={onOpenSarvamLab}
                className={`${SARVAM_LAB_BUTTON_CLASS} min-h-[44px] shrink-0 whitespace-nowrap`}
              >
                <span aria-hidden className="mr-1">
                  ✨
                </span>
                AI Tools
              </button>
            ) : null}
            <label className="flex min-h-[44px] min-w-0 flex-1 items-center gap-1.5 text-xs text-[#93a0b5] sm:flex-initial sm:gap-2 sm:text-sm">
              <span className="sr-only sm:not-sr-only sm:shrink-0">Language</span>
              <select
                aria-label="Language"
                value={player.language}
                onChange={(event) => updateLanguage(event.target.value as LanguageCode)}
                className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-white/10 bg-[#121722] px-2 py-2 text-sm text-white outline-none focus:border-[#b8ff2c] sm:max-w-none sm:px-3"
              >
                {LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {language.nativeLabel} · {language.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <nav className={`mx-auto flex max-w-7xl flex-wrap gap-2 px-4 pt-2 ${hideNav ? "hidden" : ""}`}>
        {(
          [
            ["dashboard", "Dashboard"],
            ["form", "Form Checker"],
            ["tutorial", "3D Tutorial"],
            ["tree", "Skill Tree / RAG"],
            ["progress", "Progress & Journey"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              navigateTo(id);
              if (id === "tutorial") {
                void fetch("/api/events", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ eventType: "tutorial_viewed" }),
                });
              }
            }}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${
              view === id ? "bg-[#b8ff2c] text-[#090c12]" : "border border-white/10 bg-white/5"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      <main className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-2 md:gap-2 md:py-1.5">
        <section className="rq-card flex flex-wrap items-center justify-between gap-2 rounded-3xl px-4 py-2 text-sm md:py-1">
          <div className="hidden flex-wrap gap-2 md:flex">
            {RANK_LADDER.map((rank) => (
              <span
                key={rank}
                className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${
                  rankTitle(level) === rank ? "bg-[#b8ff2c] text-[#090c12]" : "bg-white/10 text-[#93a0b5]"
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
            className="flex min-h-[44px] items-center gap-2 text-xs text-[#93a0b5]"
          >
            <span
              className={`relative h-6 w-11 rounded-full transition ${
                player.streakFreeze ? "bg-[#b8ff2c]" : "bg-white/15"
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#090c12] shadow transition ${
                  player.streakFreeze ? "left-5" : "left-0.5"
                }`}
              />
            </span>
            Streak freeze
          </button>
          <p className="text-xs text-[#93a0b5]">
            PR log · {player.loggedSets[0] ? `${player.loggedSets[0].exercise} ${player.loggedSets[0].reps || player.loggedSets[0].holdSeconds}` : "No sets yet"}
          </p>
          <button
            type="button"
            onClick={() => setShowQuickSetup(true)}
            className={`flex min-h-[44px] items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              !journey?.userProfile?.onboardingCompleted
                ? "border border-[#b8ff2c] bg-[#b8ff2c]/15 text-[#eaffb0] shadow-[0_0_20px_rgba(184,255,44,0.2)]"
                : "border border-[#b8ff2c]/40 text-[#b8ff2c]"
            }`}
          >
            {!journey?.userProfile?.onboardingCompleted ? (
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#b8ff2c] opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#b8ff2c]" />
              </span>
            ) : null}
            {!journey?.userProfile?.onboardingCompleted ? "Set 2027 Goal" : "Goal & Plan"}
          </button>
        </section>
        {profileToast ? (
          <div className="mb-2 rounded-2xl border border-[#b8ff2c]/30 bg-[#b8ff2c]/10 px-4 py-2 text-sm text-[#eaffb0]">
            {profileToast}
          </div>
        ) : null}
        {view === "dashboard" ? (
          <div className="space-y-2">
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
            {onStartWorkout ? (
              <RecoveryModeCard
                languageCode={player.language}
                coachPersona={journey?.userProfile?.coachPersona ?? "encouraging"}
                busy={quickSetupSaving}
                onStartSession={onStartWorkout}
                onQuickComplete={async (group: SoreMuscleGroup) => {
                  await saveUserProfile({ action: "completeRecovery", soreGroup: group });
                }}
                onAnnounce={onAnnounce}
              />
            ) : null}
          </div>
        ) : null}
        {view === "dashboard" ? (
          <NextActionStrip
            setsToday={(journey?.todaySets ?? []).reduce((sum, log) => sum + log.sets, 0)}
            dailyTargetSets={journey?.profile.dailyTargetSets ?? 3}
            onQuickWin={() =>
              void persistManualSet({
                exerciseId: "push-standard",
                exerciseName: "Push-Ups",
                reps: 10,
              })
            }
          />
        ) : null}

        {sarvamConfigured === false ? (
          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            Sarvam API key is missing on the server. Add `SARVAM_API_KEY` to `.env.local` and restart `npm run dev`.
          </div>
        ) : null}

        {view === "form" ? (
          <FormChecker
            busy={formBusy}
            critique={formCritique}
            critiqueLoading={formBusy}
            audioReady={Boolean(formAudioUrl)}
            playing={formPlaying}
            error={formError}
            initialMovement={formMovementPick ?? undefined}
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
        ) : null}

        {view === "progress" ? (
          <ProgressJourney
            snapshot={journey}
            language={player.language}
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
        ) : null}

        {view === "tutorial" ? (
          <section className="rq-card overflow-x-hidden rounded-[28px] p-4 md:p-5">
            <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Interactive 3D Tutorial</p>
            <h2 className="font-[family-name:var(--font-bebas)] text-4xl">
              {CORE_TUTORIAL_MOVES.find((item) => item.id === tutorialMove)?.label ?? selectedNode.name}
            </h2>
            <div className="rq-pill-scroll mt-3">
              {CORE_TUTORIAL_MOVES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTutorialMovePick(item.id)}
                  className={`min-h-[44px] shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                    tutorialMove === item.id
                      ? "bg-[#b8ff2c] text-[#090c12]"
                      : "border border-white/15 bg-white/5 text-[#eaffb0]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <Exercise3DViewerLazy
              move={tutorialMove}
              onOpenFormChecker={(exerciseId) => {
                openFormChecker(exerciseId as FormMovementId);
              }}
            />
          </section>
        ) : null}

        <section className={`grid gap-3 lg:grid-cols-12 ${view === "dashboard" ? "" : "hidden"}`}>
          <article className="rq-card rq-glow rounded-[28px] p-4 md:p-3 lg:col-span-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 md:mb-2">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Hands-Free Sarvam Voice Coach</p>
                <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-none">
                  Speak the set. Hear the next cue.
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">
                  Live pipeline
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
              </div>
            </div>

            <div className={`flex flex-col items-center gap-1 rounded-3xl border border-white/5 bg-black/20 px-4 ${coach ? "py-1" : "py-2"}`}>
              <button
                type="button"
                onClick={() => void toggleRecording()}
                disabled={busy && !recording}
                className={`flex min-h-[48px] min-w-[48px] items-center justify-center rounded-full transition focus-visible:ring-2 focus-visible:ring-emerald-400 ${coach ? "h-12 w-12 text-xl" : "h-14 w-14 text-2xl"} ${
                  recording
                    ? "rq-mic-live bg-red-500 text-white"
                    : "bg-[#b8ff2c] text-[#090c12] hover:scale-105"
                }`}
                aria-label={recording ? "Stop recording" : "Tap to speak"}
              >
                {recording ? "■" : "🎙"}
              </button>
              <p className="text-sm text-[#93a0b5]">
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
                  className="rounded-full border border-[#b8ff2c]/25 bg-[#b8ff2c]/10 px-3 py-2 text-left text-xs text-[#eaffb0] transition hover:bg-[#b8ff2c]/20 disabled:opacity-50"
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
                    className="min-h-[44px] rounded-xl border border-white/10 bg-[#0b1018] px-2 py-1 text-xs"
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
                    className="min-h-[44px] rounded-full bg-[#b8ff2c] px-3 py-1 text-xs font-bold text-[#090c12] focus-visible:ring-2 focus-visible:ring-emerald-400"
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
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder='Type a set: "aaj 8 pull ups kiye…"'
                  className="min-h-[44px] flex-1 rounded-2xl border border-white/10 bg-[#0b1018] px-4 py-2 text-base outline-none focus:border-[#b8ff2c]"
                />
                <button
                  type="button"
                  disabled={lidBusy}
                  onClick={() => void autoDetectLanguage()}
                  className="min-h-[44px] shrink-0 rounded-full border border-sky-400/40 bg-sky-400/10 px-3 text-xs font-bold text-sky-100 focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50"
                >
                  {lidBusy ? "Detecting…" : "Auto-Detect"}
                </button>
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="min-h-[44px] w-full whitespace-nowrap rounded-2xl bg-[#b8ff2c] px-4 py-2 text-sm font-bold text-[#090c12] focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50 sm:w-auto"
                >
                  Log set
                </button>
              </div>
            </form>

            <PipelineStrip pipeline={pipeline} />
          </article>

          <article className="rq-card rounded-[28px] p-4 md:p-3 lg:col-span-7">
            <div className="mb-3 flex items-start justify-between gap-4 md:mb-2">
              <div>
                <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Today&apos;s Quest</p>
                <h1 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-none">
                  Pull Progression: 3×8 Clean Pull-Ups
                </h1>
                <p className="mt-1 text-sm text-[#93a0b5]">
                  Unlock target: <span className="text-white">{nextUnlock}</span>
                </p>
              </div>
              <QuestRing progress={questProgress} />
            </div>
            <div className="mb-3 h-2 overflow-hidden rounded-full bg-white/10 md:mb-2">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#b8ff2c] to-emerald-400 transition-all duration-700"
                style={{ width: `${questProgress}%` }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Stat label="Sets today" value={`${questSets}/${questTarget}`} />
              <Stat label="Benchmark" value={questNode.targetReps ? `3×${questNode.targetReps}` : "Hold"} />
              <Stat label="Total XP" value={String(player.xp)} />
            </div>

            {error ? (
              <p className="mt-3 rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {error}
              </p>
            ) : null}

            {transcript ? (
              <p className="mt-3 rounded-2xl bg-white/5 px-4 py-2 text-sm text-[#d7e0ee]">
                <span className="text-[#93a0b5]">Transcript · </span>
                {transcript}
              </p>
            ) : (
              <p className="mt-3 text-sm text-[#93a0b5]">Log a set to see the coach response and Bulbul audio here.</p>
            )}

            {setResult ? (
              <div className="mt-2 flex flex-wrap gap-2">
                <span className="rounded-full bg-[#b8ff2c] px-3 py-1 text-xs font-bold text-[#090c12]">
                  +{canonicalXpEarned(persistedXpEarned, setResult.xpEarned)} XP · +{loggedSets} Set
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-xs">
                  {setResult.exercise} · {setResult.holdSeconds ? `${setResult.holdSeconds}s` : `${setResult.reps} reps`}
                </span>
              </div>
            ) : null}

            {coach ? (
              <div className="mt-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-sm leading-6 text-emerald-50">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-[0.2em] text-emerald-200">Coach reply</p>
                  {TRANSLITERATE_LANGUAGES.includes(player.language) ? (
                    <button
                      type="button"
                      disabled={scriptBusy}
                      onClick={() => void toggleCoachScript()}
                      className="min-h-[44px] rounded-full border border-emerald-300/40 px-3 text-xs font-bold text-emerald-100 focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
                    >
                      {coachScriptRoman ? "Roman ↔ Native" : "Native ↔ Roman"}
                    </button>
                  ) : null}
                </div>
                {setResult?.formNote ? <p className="mb-1 text-emerald-200">{setResult.formNote}</p> : null}
                <p>{coachReplyText ?? (doubtResult?.answer ?? coach.coachCue)}</p>
                {coach.ragNodeIds?.length ? (
                  <p className="mt-1 text-xs text-emerald-200">
                    Sources · {formatRagSourceLabels(coach.ragNodeIds).join(", ")}
                  </p>
                ) : null}
              </div>
            ) : null}

            {audioUrl ? (
              <div className="mt-2 flex items-center justify-between rounded-2xl border border-white/10 bg-black/30 px-4 py-2">
                <div className="flex items-center gap-3">
                  <div className={`rq-wave flex items-end gap-1 ${playing ? "" : "opacity-40"}`}>
                    <span />
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Spoken by Sarvam Bulbul</p>
                    <p className="text-xs text-[#93a0b5]">
                      {pipeline.ttsModel ?? "bulbul:v4-flash"} · auto-played coaching cue
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={replayAudio}
                  className="rounded-full border border-[#b8ff2c]/40 px-3 py-1 text-xs font-semibold text-[#b8ff2c]"
                >
                  Replay
                </button>
              </div>
            ) : null}
          </article>
        </section>


        <div className={view === "tree" ? "" : "hidden"}>
          <DoubtSolverPanel language={player.language} />
        </div>
        <section className={`rq-card rounded-[28px] p-6 ${view === "tree" ? "" : "hidden"}`}>
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Skill Tree & Knowledge Base</p>
              <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl">Progression path</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {TRACKS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTrack(item.id);
                    setSelectedNodeId(SKILL_TREE_CURRENT[item.id]);
                  }}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    track === item.id
                      ? "bg-[#b8ff2c] text-[#090c12]"
                      : "border border-white/10 bg-white/5 text-[#c5d0e0]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
            <ol className="space-y-3">
              {trackNodes.map((node, index) => {
                const status = skillStatus(node, player.masteredNodeIds);
                return (
                  <li key={node.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      className={`flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left transition ${
                        selectedNodeId === node.id
                          ? "border-[#b8ff2c] bg-[#b8ff2c]/10"
                          : "border-white/8 bg-white/3 hover:border-white/20"
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${
                          status === "mastered"
                            ? "bg-emerald-400 text-[#090c12]"
                            : status === "current"
                              ? "bg-[#b8ff2c] text-[#090c12]"
                              : "bg-white/10 text-[#93a0b5]"
                        }`}
                      >
                        {index + 1}
                      </span>
                      <span className="flex-1">
                        <span className="block font-semibold">{node.name}</span>
                        <span className="block text-xs text-[#93a0b5]">{node.unlockBenchmark}</span>
                        {(node.prerequisites ?? []).length ? (
                          <span className="mt-1 flex flex-wrap gap-1">
                            {(node.prerequisites ?? []).map((id) => (
                              <span key={id} className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#c5d0e0]">
                                needs {getSkill(id)?.shortName ?? id}
                              </span>
                            ))}
                          </span>
                        ) : null}
                      </span>
                      <StatusBadge status={status} />
                    </button>
                  </li>
                );
              })}
            </ol>

            <div className="mt-5 rounded-3xl border border-white/8 bg-black/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-[#b8ff2c]">Exercise Library</p>
              <div className="mt-3 grid gap-2 md:grid-cols-3">
                <input
                  value={libraryQuery}
                  onChange={(event) => setLibraryQuery(event.target.value)}
                  placeholder="Search name or muscle"
                  className="rounded-2xl border border-white/10 bg-[#0b1018] px-3 py-2 text-sm"
                />
                <input
                  value={libraryMuscle}
                  onChange={(event) => setLibraryMuscle(event.target.value)}
                  placeholder="Muscle, e.g. abdominals"
                  className="rounded-2xl border border-white/10 bg-[#0b1018] px-3 py-2 text-sm"
                />
                <select
                  value={libraryLevel}
                  onChange={(event) => setLibraryLevel(event.target.value)}
                  className="rounded-2xl border border-white/10 bg-[#0b1018] px-3 py-2 text-sm"
                >
                  <option value="">Any level</option>
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="expert">Expert</option>
                </select>
              </div>
              <div className="mt-3 grid max-h-56 gap-2 overflow-auto md:grid-cols-2">
                {libraryHits.map((exercise) => (
                  <button
                    key={exercise.id}
                    type="button"
                    onClick={() => setLibraryPick(exercise)}
                    className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-left text-sm"
                  >
                    <span className="font-semibold">{exercise.name}</span>
                    <span className="block text-xs text-[#93a0b5]">
                      {exercise.level} · {exercise.primaryMuscles.join(", ")}
                    </span>
                  </button>
                ))}
              </div>
              {libraryPick ? (
                <div className="mt-3 rounded-2xl bg-white/5 p-3 text-sm leading-6">
                  <p className="font-semibold">{libraryPick.name}</p>
                  <p className="text-[#c5d0e0]">{libraryPick.instructions.slice(0, 3).join(" ")}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded-full border border-[#b8ff2c]/40 px-3 py-1 text-xs text-[#b8ff2c]"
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
                      className="rounded-full bg-white px-3 py-1 text-xs font-bold text-[#090c12]"
                      onClick={() =>
                        void runCoachLoop(
                          `Give a regression and form fix for ${libraryPick.name}. ${libraryPick.instructions[0] ?? ""}`,
                          { skipStt: true, mode: "doubt" },
                        )
                      }
                    >
                      Ask Sarvam 105B
                    </button>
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
      </main>

      {showQuickSetup ? (
        <QuickSetupModal
          language={player.language}
          saving={quickSetupSaving}
          initial={{
            goal: journey?.userProfile?.goal,
            coachPersona: journey?.userProfile?.coachPersona,
            equipment: journey?.userProfile?.equipment,
            language: journey?.userProfile?.language ?? player.language,
          }}
          onSkip={() => setShowQuickSetup(false)}
          onSave={(input) => {
            void saveUserProfile(input, "2027 plan saved — coach vibe updated!").then(() => {
              setShowQuickSetup(false);
            });
          }}
        />
      ) : null}

      <footer className="mx-auto flex max-w-7xl flex-col gap-2 px-4 pb-24 text-sm text-[#93a0b5] md:flex-row md:items-center md:justify-between md:pb-8">
        <p>Saaras v4 · Sarvam 105B · Bulbul v4-flash · Mayura Translate</p>
        <button
          type="button"
          onClick={() => {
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
            setPipeline(IDLE_PIPELINE);
            setError(null);
          }}
          className="rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-white hover:border-[#b8ff2c]"
        >
          Reset Demo
        </button>
      </footer>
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
        stroke="#b8ff2c"
        strokeWidth="8"
        fill="none"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 44 44)"
      />
      <text x="44" y="49" textAnchor="middle" fill="#f4f7fb" fontSize="16" fontWeight="700">
        {progress}%
      </text>
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white/5 px-3 py-3">
      <p className="text-[10px] uppercase tracking-wider text-[#93a0b5]">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  );
}

function PipelineStrip({ pipeline }: { pipeline: PipelineState }) {
  const stages = [
    { key: "stt", label: "1. Saaras v4 STT", state: pipeline.stt, ms: pipeline.sttMs },
    { key: "coach", label: "2. Sarvam 105B Coach", state: pipeline.coach, ms: pipeline.coachMs },
    { key: "tts", label: "3. Bulbul v4-flash Voice", state: pipeline.tts, ms: pipeline.ttsMs },
  ] as const;

  return (
            <div className="mt-3 grid gap-2 md:grid-cols-3">
      {stages.map((stage) => (
        <div
          key={stage.key}
          className={`rounded-2xl border px-3 py-3 text-xs ${
            stage.state === "done"
              ? "border-emerald-400/40 bg-emerald-400/10 text-emerald-200"
              : stage.state === "active"
                ? "border-[#b8ff2c]/50 bg-[#b8ff2c]/10 text-[#eaffb0]"
                : stage.state === "error"
                  ? "border-red-400/40 bg-red-500/10 text-red-200"
                  : "border-white/10 bg-white/5 text-[#93a0b5]"
          }`}
        >
          <p className="font-semibold">{stage.label}</p>
          <p className="mt-1 uppercase tracking-wider">
            {stage.state}
            {stage.ms ? ` · ${stage.ms} ms` : ""}
          </p>
        </div>
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: "mastered" | "current" | "locked" }) {
  const styles = {
    mastered: "bg-emerald-400/15 text-emerald-300",
    current: "bg-[#b8ff2c]/15 text-[#b8ff2c]",
    locked: "bg-white/10 text-[#93a0b5]",
  };
  return (
    <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase ${styles[status]}`}>
      {status}
    </span>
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
    <aside className="rounded-3xl border border-white/8 bg-black/20 p-5">
      <p className="text-xs uppercase tracking-[0.2em] text-[#b8ff2c]">{node.track}</p>
      <h3 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl">{node.name}</h3>
      <p className="mt-2 text-sm text-[#c5d0e0]">{node.unlockBenchmark}</p>
      <div className="mt-4 space-y-3 text-sm">
        <DetailList title="Form cues" items={node.formCues} />
        <DetailList title="Common mistakes" items={node.commonMistakes} />
        <p>
          <span className="text-[#93a0b5]">Regression · </span>
          {node.regression}
        </p>
        <p>
          <span className="text-[#93a0b5]">Mobility prep · </span>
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
        <label className="text-xs uppercase tracking-wider text-[#93a0b5]">Ask RepQuest Coach</label>
        <textarea
          value={doubt}
          onChange={(event) => onDoubtChange(event.target.value)}
          rows={3}
          placeholder="Why do my last pull-up reps turn into kips?"
          className="w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 py-2 text-sm outline-none focus:border-[#b8ff2c]"
        />
        <button
          type="submit"
          disabled={busy || !doubt.trim()}
          className="w-full rounded-2xl bg-white px-4 py-2 text-sm font-bold text-[#090c12] disabled:opacity-50"
        >
          Solve with Sarvam 105B
        </button>
        <button
          type="button"
          onClick={onTranslate}
          className="w-full rounded-2xl border border-[#b8ff2c]/40 px-4 py-2 text-sm font-semibold text-[#b8ff2c]"
        >
          Translate cues with Mayura
        </button>
        {translatedCues ? (
          <ul className="list-disc space-y-1 pl-5 text-sm text-[#d7e0ee]">
            {translatedCues.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        ) : null}
        {ragNodeIds.length ? (
          <p className="text-xs text-[#93a0b5]">
            Retrieved nodes · {formatRagSourceLabels(ragNodeIds).join(", ")}
          </p>
        ) : null}
      </form>
    </aside>
  );
}

function NextActionStrip({
  setsToday,
  dailyTargetSets,
  onQuickWin,
}: {
  setsToday: number;
  dailyTargetSets: number;
  onQuickWin: () => void;
}) {
  const action = nextBestAction(setsToday, dailyTargetSets);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#b8ff2c]/20 bg-[#b8ff2c]/10 px-3 py-1.5 text-sm md:py-1">
      <p>{action.message}</p>
      {action.quickWinLabel ? (
        <button
          type="button"
          onClick={onQuickWin}
          className="min-h-[48px] w-full rounded-full bg-[#b8ff2c] px-3 py-1 text-xs font-bold text-[#090c12] focus-visible:ring-2 focus-visible:ring-emerald-400 md:w-auto"
        >
          {action.quickWinLabel}
        </button>
      ) : null}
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
              ? "bg-[#b8ff2c] text-[#090c12]"
              : "border border-white/15 bg-black/30 text-[#eaffb0]"
          }`}
        >
          {id === "encouraging" ? "Encouraging" : id === "drill_sergeant" ? "Drill Sgt" : "Gym Bro"}
        </button>
      ))}
    </div>
  );
}

function DetailList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="mb-1 text-[#93a0b5]">{title}</p>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

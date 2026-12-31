import type { GeneratedPlan } from "@/lib/planGeneration";
import {
  DEFAULT_RELEASE_ANSWERS,
  RELEASE_STEP_IDS,
  parseReleaseAnswers,
  type ReleaseOnboardingAnswers,
  type ReleaseStepId,
} from "@/lib/releaseOnboarding";
import { LANGUAGES } from "@/lib/languages";

export const FUNNEL_DRAFT_KEY = "rq-release-funnel-v1";
export const FUNNEL_POSITION_KEY = "rq-release-funnel-position-v1";
const LEGACY_ANSWERS = "rq-release-answers";
const LEGACY_STEP = "rq-release-step";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export interface FunnelDraft {
  version: 1;
  step: ReleaseStepId;
  answers: ReleaseOnboardingAnswers;
  languageLabel: string;
  userId: string | null;
  revising: boolean;
}

interface FunnelPosition {
  version: 1;
  userId: string | null;
  step: "teaser" | "paywall";
  languageLabel: string;
}

export function browserFunnelStorage(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isStep(value: unknown): value is ReleaseStepId {
  return typeof value === "string" && (RELEASE_STEP_IDS as readonly string[]).includes(value);
}

function readJson(storage: Store, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function normalizeDraft(value: unknown): FunnelDraft | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (raw.version !== 1 || !isStep(raw.step) || !raw.answers || typeof raw.answers !== "object" || Array.isArray(raw.answers)) {
    return null;
  }
  const answers = parseReleaseAnswers({ ...DEFAULT_RELEASE_ANSWERS, ...(raw.answers as object) });
  if (!answers) return null;
  return {
    version: 1,
    step: raw.step,
    answers,
    languageLabel: typeof raw.languageLabel === "string" ? raw.languageLabel : languageName(answers.language),
    userId: typeof raw.userId === "string" ? raw.userId : null,
    revising: raw.revising === true,
  };
}

export function languageName(code: string): string {
  if (code === "en-IN") return "English";
  return LANGUAGES.find((language) => language.code === code)?.label ?? "English";
}

export function clearFunnelDraft(storage: Store | null = browserFunnelStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(FUNNEL_DRAFT_KEY);
    storage.removeItem(LEGACY_ANSWERS);
    storage.removeItem(LEGACY_STEP);
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

export function clearFunnelStorage(storage: Store | null = browserFunnelStorage()): void {
  clearFunnelDraft(storage);
  if (!storage) return;
  try {
    storage.removeItem(FUNNEL_POSITION_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

export function readFunnelDraft(storage: Store | null = browserFunnelStorage()): FunnelDraft | null {
  if (!storage) return null;
  try {
    const current = storage.getItem(FUNNEL_DRAFT_KEY);
    if (current !== null) return normalizeDraft(readJson(storage, FUNNEL_DRAFT_KEY));
    const legacyStep = storage.getItem(LEGACY_STEP);
    const legacyAnswers = readJson(storage, LEGACY_ANSWERS);
    if (legacyStep || legacyAnswers) {
      return normalizeDraft({
        version: 1,
        step: isStep(legacyStep) ? legacyStep : "welcome",
        answers: legacyAnswers ?? DEFAULT_RELEASE_ANSWERS,
      });
    }
  } catch {
    return null;
  }
  return null;
}

export function writeFunnelDraft(draft: Omit<FunnelDraft, "version">, storage: Store | null = browserFunnelStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(FUNNEL_DRAFT_KEY, JSON.stringify({ version: 1, ...draft }));
    storage.removeItem(LEGACY_ANSWERS);
    storage.removeItem(LEGACY_STEP);
  } catch {
    // The quiz still works for this visit if storage is unavailable.
  }
}

export function writeFunnelPosition(
  step: "teaser" | "paywall",
  userId: string | null,
  languageLabel: string,
  storage: Store | null = browserFunnelStorage(),
): void {
  if (!storage) return;
  try {
    const value: FunnelPosition = { version: 1, userId, step, languageLabel };
    storage.setItem(FUNNEL_POSITION_KEY, JSON.stringify(value));
  } catch {
    // The server still has the plan; a reload will open the teaser.
  }
}

function readFunnelPosition(storage: Store | null, userId: string | null): FunnelPosition | null {
  if (!storage) return null;
  const value = readJson(storage, FUNNEL_POSITION_KEY) as Partial<FunnelPosition> | null;
  if (!value || value.version !== 1 || (value.step !== "teaser" && value.step !== "paywall")) return null;
  if (value.userId && value.userId !== userId) return null;
  return value as FunnelPosition;
}

export interface ServerFunnelPlan {
  premium?: boolean;
  plan?: GeneratedPlan;
  answers?: ReleaseOnboardingAnswers | null;
}

export interface RestoredFunnel {
  step: ReleaseStepId | "app";
  answers: ReleaseOnboardingAnswers;
  plan: GeneratedPlan | null;
  languageLabel: string;
  revising: boolean;
  resumeBuilding: boolean;
  savedOnServer: boolean;
}

export function restoreFunnel(options: {
  signedIn: boolean;
  userId: string | null;
  server: ServerFunnelPlan | null;
  storage?: Store | null;
}): RestoredFunnel {
  const storage = options.storage === undefined ? browserFunnelStorage() : options.storage;
  let draft = readFunnelDraft(storage);

  if (draft?.userId && (!options.signedIn || draft.userId !== options.userId)) {
    clearFunnelDraft(storage);
    draft = null;
  }

  if (options.signedIn && options.server?.premium) {
    clearFunnelStorage(storage);
    return {
      step: "app",
      answers: DEFAULT_RELEASE_ANSWERS,
      plan: null,
      languageLabel: "English",
      revising: false,
      resumeBuilding: false,
      savedOnServer: true,
    };
  }

  if (options.signedIn && options.server?.plan && !draft?.revising) {
    const position = readFunnelPosition(storage, options.userId);
    const serverAnswers = options.server.answers ? parseReleaseAnswers(options.server.answers) : null;
    const answers = serverAnswers ?? draft?.answers ?? DEFAULT_RELEASE_ANSWERS;
    const step =
      position?.step ??
      (draft?.step === "paywall" ? "paywall" : "teaser");
    const languageLabel =
      position?.languageLabel ||
      (draft?.languageLabel && draft.answers.language === answers.language ? draft.languageLabel : "") ||
      languageName(answers.language);
    clearFunnelDraft(storage);
    return {
      step,
      answers,
      plan: options.server.plan,
      languageLabel,
      revising: false,
      resumeBuilding: false,
      savedOnServer: true,
    };
  }

  if (!draft) {
    return {
      step: "welcome",
      answers: DEFAULT_RELEASE_ANSWERS,
      plan: null,
      languageLabel: "English",
      revising: false,
      resumeBuilding: false,
      savedOnServer: false,
    };
  }

  let step = draft.step;
  let resumeBuilding = false;
  if (step === "building") {
    if (options.signedIn) resumeBuilding = true;
    else step = "account";
  } else if (step === "teaser" || step === "paywall") {
    step = "account";
  }

  return {
    step,
    answers: draft.answers,
    plan: null,
    languageLabel: draft.languageLabel,
    revising: draft.revising,
    resumeBuilding,
    savedOnServer: false,
  };
}

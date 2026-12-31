import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { GET as getPlan } from "@/app/api/release/plan/route";
import { POST as signup } from "@/app/api/auth/signup/route";
import { resetDbForTests } from "@/lib/db";
import { DEFAULT_RELEASE_ANSWERS } from "@/lib/releaseOnboarding";
import { fallbackGeneratedPlan } from "@/lib/planGeneration";
import { upsertSubscription } from "@/lib/subscriptionStore";
import {
  FUNNEL_DRAFT_KEY,
  FUNNEL_POSITION_KEY,
  clearFunnelDraft,
  clearFunnelStorage,
  readFunnelDraft,
  restoreFunnel,
  writeFunnelDraft,
  writeFunnelPosition,
  type ServerFunnelPlan,
} from "@/lib/releaseFunnelStorage";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

const answers = { ...DEFAULT_RELEASE_ANSWERS, maxPushups: 14, trainingDays: ["thu", "sat"] as typeof DEFAULT_RELEASE_ANSWERS.trainingDays };
const plan = fallbackGeneratedPlan(answers);

function draft(storage: MemoryStorage, step: Parameters<typeof writeFunnelDraft>[0]["step"], userId: string | null = null, revising = false) {
  writeFunnelDraft({ step, answers, languageLabel: "English", userId, revising }, storage);
}

describe("funnel draft storage", () => {
  let storage: MemoryStorage;
  beforeEach(() => {
    storage = new MemoryStorage();
  });

  it("saves a versioned draft and restores the same quiz step and answers", () => {
    draft(storage, "pullups");
    expect(JSON.parse(storage.getItem(FUNNEL_DRAFT_KEY)!).version).toBe(1);
    const restored = restoreFunnel({ signedIn: false, userId: null, server: null, storage });
    expect(restored.step).toBe("pullups");
    expect(restored.answers).toMatchObject({ maxPushups: 14, trainingDays: ["thu", "sat"] });
    expect(readFunnelDraft(storage)?.step).toBe("pullups");
  });

  it("ignores corrupt data and unknown storage versions", () => {
    storage.setItem(FUNNEL_DRAFT_KEY, "{broken");
    expect(readFunnelDraft(storage)).toBeNull();
    storage.setItem(FUNNEL_DRAFT_KEY, JSON.stringify({ version: 99, step: "pullups", answers }));
    expect(readFunnelDraft(storage)).toBeNull();
    storage.setItem(FUNNEL_DRAFT_KEY, JSON.stringify({ version: 1, step: "unknown", answers }));
    expect(readFunnelDraft(storage)).toBeNull();
  });

  it("migrates the previous unversioned draft", () => {
    storage.setItem("rq-release-answers", JSON.stringify(answers));
    storage.setItem("rq-release-step", "schedule");
    const migrated = readFunnelDraft(storage);
    expect(migrated).toMatchObject({ version: 1, step: "schedule" });
    writeFunnelDraft(migrated!, storage);
    expect(storage.getItem("rq-release-step")).toBeNull();
    expect(storage.getItem(FUNNEL_DRAFT_KEY)).not.toBeNull();
  });

  it("resumes plan generation if a signed-in user reloads while the plan is building", () => {
    draft(storage, "building");
    expect(restoreFunnel({ signedIn: true, userId: "u1", server: null, storage })).toMatchObject({
      step: "building",
      resumeBuilding: true,
      answers: { maxPushups: 14 },
    });
    expect(restoreFunnel({ signedIn: false, userId: null, server: null, storage })).toMatchObject({
      step: "account",
      resumeBuilding: false,
    });
  });

  it("uses the server plan after it is saved and clears the local draft", () => {
    draft(storage, "building");
    const restored = restoreFunnel({
      signedIn: true,
      userId: "u1",
      server: { plan, answers, premium: false },
      storage,
    });
    expect(restored).toMatchObject({ step: "teaser", plan, savedOnServer: true });
    expect(storage.getItem(FUNNEL_DRAFT_KEY)).toBeNull();

    writeFunnelPosition("paywall", "u1", "Hinglish", storage);
    const position = JSON.parse(storage.getItem(FUNNEL_POSITION_KEY)!);
    expect(position.answers).toBeUndefined();
    expect(restoreFunnel({
      signedIn: true,
      userId: "u1",
      server: { plan, answers, premium: false },
      storage,
    })).toMatchObject({ step: "paywall", answers: { maxPushups: 14 }, languageLabel: "Hinglish" });

    expect(restoreFunnel({
      signedIn: true,
      userId: "u2",
      server: { plan, answers, premium: false },
      storage,
    }).step).toBe("teaser");
  });

  it("keeps edits when a user goes back from the teaser to revise answers", () => {
    draft(storage, "progress", "u1", true);
    expect(restoreFunnel({
      signedIn: true,
      userId: "u1",
      server: { plan, answers: DEFAULT_RELEASE_ANSWERS, premium: false },
      storage,
    })).toMatchObject({ step: "progress", revising: true, answers: { maxPushups: 14 } });
  });

  it("does not show one account's draft to another account or a signed-out visitor", () => {
    draft(storage, "pullups", "u1");
    expect(restoreFunnel({ signedIn: true, userId: "u2", server: null, storage }).step).toBe("welcome");
    expect(storage.getItem(FUNNEL_DRAFT_KEY)).toBeNull();
    draft(storage, "pullups", "u1");
    expect(restoreFunnel({ signedIn: false, userId: null, server: null, storage }).step).toBe("welcome");
  });

  it("opens the app for a premium user and clears all funnel storage", () => {
    draft(storage, "pullups", "u1");
    writeFunnelPosition("paywall", "u1", "English", storage);
    expect(restoreFunnel({
      signedIn: true,
      userId: "u1",
      server: { plan, answers, premium: true },
      storage,
    }).step).toBe("app");
    expect(storage.data.size).toBe(0);
    clearFunnelDraft(null);
    clearFunnelStorage(storage);
  });

  it("does not fail when browser storage is blocked", () => {
    const blocked = {
      getItem() { throw new Error("blocked"); },
      setItem() { throw new Error("blocked"); },
      removeItem() { throw new Error("blocked"); },
    };
    expect(readFunnelDraft(blocked)).toBeNull();
    expect(() => writeFunnelDraft({ step: "goal", answers, languageLabel: "English", userId: null, revising: false }, blocked)).not.toThrow();
  });
});

describe("restoring a signed-in plan from the API", () => {
  let dataDir = "";
  beforeEach(() => {
    dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-resume-"));
    process.env.REPQUEST_DATA_DIR = dataDir;
    resetDbForTests();
    vi.stubEnv("REPQUEST_RELEASE_MODE", "1");
    vi.stubEnv("REPQUEST_GUEST_DEMO", "0");
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("SARVAM_API_KEY", "");
  });
  afterEach(() => {
    resetDbForTests();
    fs.rmSync(dataDir, { recursive: true, force: true });
    delete process.env.REPQUEST_DATA_DIR;
    vi.unstubAllEnvs();
  });

  async function create(email: string) {
    const response = await signup(new Request("http://localhost/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password: "password1", displayName: "Test" }),
    }));
    const data = (await response.json()) as { user: { id: string } };
    return { id: data.user.id, cookie: (response.headers.get("set-cookie") ?? "").split(";")[0] };
  }

  it("returns the saved answers only to their owner and reports premium access", async () => {
    const user = await create("resume@example.com");
    const other = await create("other-resume@example.com");
    const request = (cookie: string) => new Request("http://localhost/api/release/plan", { headers: { cookie } });

    expect((await getPlan(request(user.cookie))).status).toBe(404);
    const { saveGeneratedPlan, saveOnboardingAnswers } = await import("@/lib/subscriptionStore");
    saveOnboardingAnswers(user.id, JSON.stringify(answers));
    saveGeneratedPlan(user.id, JSON.stringify(plan), "fallback");

    const saved = (await (await getPlan(request(user.cookie))).json()) as ServerFunnelPlan & { userId: string };
    expect(saved.userId).toBe(user.id);
    expect(saved.answers).toMatchObject({ maxPushups: 14 });
    expect(saved.premium).toBe(false);
    expect(saved.plan?.days[1]?.blocks).toEqual(["Locked until you start the plan"]);
    expect((await getPlan(request(other.cookie))).status).toBe(404);
    expect((await getPlan(new Request("http://localhost/api/release/plan"))).status).toBe(401);

    upsertSubscription({
      userId: user.id,
      provider: "razorpay",
      providerSubscriptionId: "order_resume",
      planInterval: "monthly",
      status: "active",
      trialEndsAt: null,
      currentPeriodEnd: new Date(Date.now() + 86400000).toISOString(),
      cancelAtPeriodEnd: false,
    });
    const premium = (await (await getPlan(request(user.cookie))).json()) as ServerFunnelPlan;
    expect(premium.premium).toBe(true);
  }, 20000);
});

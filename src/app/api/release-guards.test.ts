import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as signup } from "@/app/api/auth/signup/route";
import { GET as getState } from "@/app/api/state/route";
import { POST as postLog } from "@/app/api/logs/route";
import { POST as webhook } from "@/app/api/billing/webhook/route";
import { resetDbForTests } from "@/lib/db";
import { hmacSha256Hex } from "@/lib/payments/signature";

let dataDir = "";

beforeEach(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "repquest-release-"));
  process.env.REPQUEST_DATA_DIR = dataDir;
  resetDbForTests();
  vi.stubEnv("REPQUEST_RELEASE_MODE", "1");
  vi.stubEnv("NEXT_PUBLIC_REPQUEST_RELEASE_MODE", "1");
  vi.stubEnv("REPQUEST_GUEST_DEMO", "0");
  vi.stubEnv("NODE_ENV", "test");
});

afterEach(() => {
  resetDbForTests();
  fs.rmSync(dataDir, { recursive: true, force: true });
  delete process.env.REPQUEST_DATA_DIR;
  vi.unstubAllEnvs();
});

function cookieFrom(response: Response): string {
  const header = response.headers.get("set-cookie") ?? "";
  return header.split(";")[0] ?? "";
}

describe("release auth and paywall guards", () => {
  it("rejects athlete state without a session", async () => {
    const response = await getState(new Request("http://localhost/api/state"));
    expect(response.status).toBe(401);
  });

  it("lets a verified account read state and blocks logs until subscribed", async () => {
    const created = await signup(
      new Request("http://localhost/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "athlete@example.com",
          password: "password1",
          displayName: "Athlete",
        }),
      }),
    );
    expect(created.status).toBe(200);
    const cookie = cookieFrom(created);

    const state = await getState(
      new Request("http://localhost/api/state", { headers: { cookie } }),
    );
    expect(state.status).toBe(200);

    const log = await postLog(
      new Request("http://localhost/api/logs", {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({
          exerciseId: "push_up",
          exerciseName: "Push-up",
          reps: 8,
          sets: 1,
        }),
      }),
    );
    expect(log.status).toBe(402);
  });

  it("rejects a webhook with a bad signature", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "whsec_test");
    vi.stubEnv("PAYMENT_PROVIDER", "razorpay");
    const response = await webhook(
      new Request("http://localhost/api/billing/webhook", {
        method: "POST",
        headers: { "x-razorpay-signature": "bad" },
        body: '{"event":"subscription.activated"}',
      }),
    );
    expect(response.status).toBe(400);
  });

  it("accepts a signed webhook", async () => {
    vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "whsec_test");
    const body = JSON.stringify({
      event: "subscription.activated",
      payload: { subscription: { entity: { id: "sub_1", status: "active", notes: { userId: "user:missing" } } } },
    });
    const response = await webhook(
      new Request("http://localhost/api/billing/webhook", {
        method: "POST",
        headers: {
          "x-razorpay-signature": hmacSha256Hex("whsec_test", body),
          "x-razorpay-event-id": "evt_1",
        },
        body,
      }),
    );
    expect(response.status).toBe(200);
  });
});

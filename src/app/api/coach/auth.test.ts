import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/coach/route";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("coach route caller checks", () => {
  it("allows the local simulated viewer outside production", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("CURSOR_APP_ID", "");
    vi.stubEnv("VERCEL", "");

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        body: JSON.stringify({ text: "" }),
      }),
    );

    expect(response.status).toBe(400);
  });

  it("returns 401 in production when the caller is not verified", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CURSOR_APP_ID", "app_test");
    vi.stubEnv("VERCEL", "");

    const response = await POST(
      new Request("http://localhost/api/coach", {
        method: "POST",
        body: JSON.stringify({ text: "8 pull ups" }),
      }),
    );

    expect(response.status).toBe(401);
  });
});

import { describe, expect, it } from "vitest";
import nextConfig, { CONTENT_SECURITY_POLICY } from "../../../next.config";

describe("next.config security", () => {
  it("disables the X-Powered-By header", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("applies Content-Security-Policy on all routes", async () => {
    const routes = await nextConfig.headers?.();
    const pathRule = routes?.find((entry) => entry.source === "/(.*)");
    expect(pathRule).toBeDefined();
    const csp = pathRule?.headers.find((header) => header.key === "Content-Security-Policy");
    expect(csp?.value).toBe(CONTENT_SECURITY_POLICY);
    expect(csp?.value).toContain("frame-ancestors 'self'");
    expect(csp?.value).toContain("https://*.grok.bot");
    expect(csp?.value).toContain("https://*.cursor.com");
    expect(csp?.value).toContain("frame-src");
    expect(csp?.value).toContain("https://www.youtube-nocookie.com");
    const nosniff = pathRule?.headers.find((header) => header.key === "X-Content-Type-Options");
    expect(nosniff?.value).toBe("nosniff");
    const xfo = pathRule?.headers.find((header) => header.key === "X-Frame-Options");
    expect(xfo).toBeUndefined();
  });
});
/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it } from "vitest";
import {
  CRICKET_PR_COMMENTARY_KEY,
  formatCricketPrLine,
  readCricketPrCommentaryEnabled,
  writeCricketPrCommentaryEnabled,
} from "@/lib/cricketPrCommentary";

describe("cricketPrCommentary", () => {
  afterEach(() => {
    window.localStorage.removeItem(CRICKET_PR_COMMENTARY_KEY);
  });

  it("defaults off and persists opt-in", () => {
    expect(readCricketPrCommentaryEnabled()).toBe(false);
    writeCricketPrCommentaryEnabled(true);
    expect(readCricketPrCommentaryEnabled()).toBe(true);
    writeCricketPrCommentaryEnabled(false);
    expect(readCricketPrCommentaryEnabled()).toBe(false);
  });

  it("formats a PR line with exercise detail", () => {
    const line = formatCricketPrLine({
      exerciseName: "Pull-Ups",
      reps: 12,
      holdSeconds: null,
      language: "en-IN",
    });
    expect(line).toContain("Pull-Ups");
    expect(line).toContain("12");
  });
});
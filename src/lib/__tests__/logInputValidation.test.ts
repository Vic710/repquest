import { describe, expect, it } from "vitest";
import {
  boundTelemetryJson,
  capLogString,
  clampLogHoldSeconds,
  clampLogReps,
  clampLogSets,
  FORM_TELEMETRY_JSON_MAX,
} from "@/lib/logInputValidation";

describe("logInputValidation", () => {
  it("clamps reps and sets to audit bounds", () => {
    expect(clampLogReps(9999)).toBe(500);
    expect(clampLogReps(0)).toBe(1);
    expect(clampLogSets(0)).toBe(1);
    expect(clampLogSets(99)).toBe(50);
  });

  it("clamps hold seconds and caps strings", () => {
    expect(clampLogHoldSeconds(9000)).toBe(3600);
    expect(clampLogHoldSeconds(null)).toBeNull();
    expect(capLogString("x".repeat(200), 120).length).toBe(120);
  });

  it("bounds telemetry json length", () => {
    const long = "x".repeat(FORM_TELEMETRY_JSON_MAX + 100);
    expect(boundTelemetryJson(long).length).toBe(FORM_TELEMETRY_JSON_MAX);
  });
});
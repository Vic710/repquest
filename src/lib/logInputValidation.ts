export const LOG_EXERCISE_NAME_MAX = 120;
export const LOG_TEXT_FIELD_MAX = 500;
export const FORM_TELEMETRY_JSON_MAX = 8_000;

function clampRoundedInt(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.round(parsed)));
}

export function clampLogReps(value: unknown): number {
  return clampRoundedInt(value, 1, 500, 1);
}

export function clampLogSets(value: unknown): number {
  return clampRoundedInt(value, 1, 50, 1);
}

export function clampLogHoldSeconds(value: unknown): number | null {
  if (value == null || value === "") {
    return null;
  }
  return clampRoundedInt(value, 0, 3600, 0);
}

export function clampLogRpe(value: unknown): number | null {
  if (value == null || value === "") {
    return null;
  }
  return clampRoundedInt(value, 1, 10, 7);
}

export function capLogString(value: unknown, maxLen: number): string {
  return String(value ?? "")
    .trim()
    .slice(0, maxLen);
}

export function boundTelemetryJson(serialized: string): string {
  if (serialized.length <= FORM_TELEMETRY_JSON_MAX) {
    return serialized;
  }
  return serialized.slice(0, FORM_TELEMETRY_JSON_MAX);
}
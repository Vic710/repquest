export type HapticPattern = "log" | "pr" | "rankup" | "tick";

const PATTERNS: Record<HapticPattern, number[]> = {
  log: [14],
  pr: [18, 42, 72],
  rankup: [24, 48, 24, 90],
  tick: [8],
};

/** Safe `navigator.vibrate` wrapper; no-ops when unavailable. */
export function triggerHaptic(pattern: HapticPattern): void {
  if (typeof navigator === "undefined") return;
  const vibrate = navigator.vibrate;
  if (typeof vibrate !== "function") return;
  try {
    vibrate.call(navigator, PATTERNS[pattern]);
  } catch {
    // Ignore unsupported or blocked vibration.
  }
}
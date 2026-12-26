export const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

export const VIDEO_ACCEPT_MIME = [
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export type VideoMime = (typeof VIDEO_ACCEPT_MIME)[number];

export type VerificationMethod = "video_pose" | "live_camera";

export const VERIFICATION_METHODS: VerificationMethod[] = [
  "video_pose",
  "live_camera",
];

export const VERIFIED_FORM_MIN = 60;
export const VERIFIED_XP_MULTIPLIER = 1.5;
export const SAMPLE_CLIP_DURATION_MS = 6000;

export function validateVideoUploadFile(
  file: Pick<File, "type" | "size" | "name">,
): { ok: true } | { ok: false; message: string } {
  const type = file.type.toLowerCase();
  if (
    !VIDEO_ACCEPT_MIME.includes(type as VideoMime) &&
    !/\.(mp4|webm|mov)$/i.test(file.name)
  ) {
    return {
      ok: false,
      message: "Use MP4, WebM, or MOV — phone camera roll clips work great.",
    };
  }
  if (file.size > VIDEO_MAX_BYTES) {
    return {
      ok: false,
      message: "That clip is over 50 MB. Trim it or export a shorter take.",
    };
  }
  return { ok: true };
}

export function parseVerificationMethod(
  value: unknown,
): VerificationMethod | null {
  if (typeof value !== "string") return null;
  return VERIFICATION_METHODS.includes(value as VerificationMethod)
    ? (value as VerificationMethod)
    : null;
}

export function parseFormScore(value: unknown): number | "invalid" | null {
  if (value == null || value === "") return null;
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 0 || n > 100) return "invalid";
  return n;
}

export function verifiedXpTotal(baseXp: number): number {
  return Math.round(baseXp * VERIFIED_XP_MULTIPLIER);
}

export function verifiedXpBonus(baseXp: number): number {
  return verifiedXpTotal(baseXp) - baseXp;
}

export function computeVerificationVerdict(input: {
  reps: number;
  avgFormScore: number;
}): {
  isVerified: boolean;
  xpBonusLabel: string;
  summaryCue: string;
} {
  const avg = Math.round(input.avgFormScore);
  const isVerified =
    input.reps >= 1 && avg >= VERIFIED_FORM_MIN;
  return {
    isVerified,
    xpBonusLabel: "+50% XP",
    summaryCue: isVerified
      ? `Solid work — ${input.reps} reps at ${avg}% form clears verification.`
      : input.reps < 1
        ? "No full reps detected. Film from the side with your whole body in frame."
        : `Form averaged ${avg}%. Aim for ${VERIFIED_FORM_MIN}%+ to earn the verified bonus.`,
  };
}

/** Rolling mean for per-frame form scores during clip analysis. */
export function averageFormScore(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sum = samples.reduce((acc, value) => acc + value, 0);
  return sum / samples.length;
}
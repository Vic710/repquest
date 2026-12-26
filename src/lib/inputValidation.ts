const AUDIO_MIME = /^audio\//i;
const SCAN_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
]);
const SCAN_EXT = /\.(pdf|png|jpe?g|webp)$/i;

export const LIMITS = {
  sttAudioBytes: 10_000_000,
  scanBytes: 8_000_000,
  voiceCloneAudioBytes: 10_000_000,
  coachText: 500,
  doubtText: 500,
  ttsText: 400,
  translateText: 1000,
  lidText: 1000,
  transliterateText: 1000,
} as const;

export function rejectTextLength(
  text: string,
  max: number,
  label: string,
): Response | null {
  if (text.length <= max) return null;
  return Response.json(
    { error: `Keep ${label} under ${max} characters.` },
    { status: 400 },
  );
}

export function validateAudioUpload(file: Blob, maxBytes: number): Response | null {
  if (file.size === 0) {
    return Response.json({ error: "Audio file is required." }, { status: 400 });
  }
  if (file.size > maxBytes) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }
  const type = file.type?.trim() ?? "";
  if (type && !AUDIO_MIME.test(type)) {
    return Response.json(
      { error: "Unsupported audio type. Use a standard audio/* file." },
      { status: 400 },
    );
  }
  return null;
}

export function validateScanUpload(
  file: Blob,
  filename: string,
  maxBytes: number,
): Response | null {
  if (file.size === 0) {
    return Response.json({ error: "A PDF or image file is required." }, { status: 400 });
  }
  if (file.size > maxBytes) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }
  const type = file.type?.trim().toLowerCase() ?? "";
  const name = filename.toLowerCase();
  const mimeOk = type ? SCAN_MIME.has(type) : SCAN_EXT.test(name);
  if (!mimeOk) {
    return Response.json(
      {
        error:
          "Unsupported file type. Use application/pdf or image/png, image/jpeg, or image/webp.",
      },
      { status: 400 },
    );
  }
  return null;
}
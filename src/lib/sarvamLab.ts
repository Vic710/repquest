import { extractJsonObject } from "@/lib/parse";
import { chatComplete, isSarvamConfigured } from "@/lib/sarvam";

const SARVAM_BASE = "https://api.sarvam.ai";

export const SAMPLE_WHITEBOARD_MARKDOWN = `# Gym Whiteboard
- Pull-Ups: 3 sets x 8 reps. Dead hang first.
- Push-Ups: 3 sets x 12 reps. Full lockout.
- Squats: 4 sets x 10 reps. Depth below parallel.
`;

export interface LidResult {
  language_code: string;
  script_code: string;
  source: "sarvam" | "fallback";
}

export interface TransliterateResult {
  transliterated_text: string;
  source_language_code: string;
  target_language_code: string;
  source: "sarvam" | "fallback";
}

export interface ScannedExercise {
  name: string;
  sets: number;
  reps: number;
  notes: string;
}

export interface ScanWorkoutResult {
  title: string;
  rawMarkdown: string;
  exercises: ScannedExercise[];
  source: "sarvam-vision" | "fallback";
}

function sarvamHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set("api-subscription-key", process.env.SARVAM_API_KEY?.trim() ?? "");
  return headers;
}

export function fallbackIdentifyLanguage(input: string): LidResult {
  if (/[\u0900-\u097F]/.test(input)) {
    const marathiHint = /\b(आहे|नाही|करतो|मध्ये)\b/.test(input);
    return {
      language_code: marathiHint ? "mr-IN" : "hi-IN",
      script_code: "Deva",
      source: "fallback",
    };
  }
  if (/[\u0980-\u09FF]/.test(input)) {
    return { language_code: "bn-IN", script_code: "Beng", source: "fallback" };
  }
  if (/[\u0B80-\u0BFF]/.test(input)) {
    return { language_code: "ta-IN", script_code: "Taml", source: "fallback" };
  }
  if (/[\u0C00-\u0C7F]/.test(input)) {
    return { language_code: "te-IN", script_code: "Telu", source: "fallback" };
  }
  return { language_code: "en-IN", script_code: "Latn", source: "fallback" };
}

const HINGLISH_TO_DEVA: Record<string, string> = {
  "bhai, kipping band karo": "भाई, किपिंग बंद करो",
  "aaj 8 pull ups kiye": "आज 8 पुल अप्स किए",
};

const DEVA_TO_HINGLISH: Record<string, string> = {
  "भाई, किपिंग बंद करो": "Bhai, kipping band karo",
  "आज 8 पुल अप्स किए": "Aaj 8 pull ups kiye",
};

export function fallbackTransliterate(
  input: string,
  sourceLanguage: string,
  targetLanguage: string,
): TransliterateResult {
  const key = input.trim().toLowerCase();
  let transliterated = input;
  if (targetLanguage !== "en-IN" && HINGLISH_TO_DEVA[key]) {
    transliterated = HINGLISH_TO_DEVA[key];
  } else if (targetLanguage === "en-IN" && DEVA_TO_HINGLISH[input.trim()]) {
    transliterated = DEVA_TO_HINGLISH[input.trim()];
  }
  return {
    transliterated_text: transliterated,
    source_language_code: sourceLanguage,
    target_language_code: targetLanguage,
    source: "fallback",
  };
}

export function parseWorkoutMarkdown(markdown: string): ScanWorkoutResult {
  const lines = markdown
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const titleLine = lines.find((line) => line.startsWith("#")) ?? "Scanned workout";
  const title = titleLine.replace(/^#+\s*/, "") || "Scanned workout";
  const exercises: ScannedExercise[] = [];

  for (const line of lines) {
    const match = line.match(
      /(?:^[-*]\s*)?([A-Za-z][A-Za-z0-9 +/'()-]{1,40})\s*[:\-–]?\s*(\d+)\s*(?:sets?)?\s*[x×]\s*(\d+)\s*(?:reps?)?/i,
    );
    if (!match) continue;
    exercises.push({
      name: match[1].trim(),
      sets: Math.max(1, Number(match[2])),
      reps: Math.max(0, Number(match[3])),
      notes: line.replace(/^[-*]\s*/, ""),
    });
  }

  return {
    title,
    rawMarkdown: markdown,
    exercises,
    source: "fallback",
  };
}

export function sampleScanWorkout(): ScanWorkoutResult {
  return { ...parseWorkoutMarkdown(SAMPLE_WHITEBOARD_MARKDOWN), source: "fallback" };
}

export async function identifyLanguage(input: string): Promise<LidResult> {
  if (!isSarvamConfigured()) {
    return fallbackIdentifyLanguage(input);
  }
  const response = await fetch(`${SARVAM_BASE}/text-lid`, {
    method: "POST",
    headers: sarvamHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ input }),
  });
  if (!response.ok) {
    return fallbackIdentifyLanguage(input);
  }
  const data = (await response.json()) as {
    language_code?: string | null;
    script_code?: string | null;
  };
  return {
    language_code: data.language_code || fallbackIdentifyLanguage(input).language_code,
    script_code: data.script_code || fallbackIdentifyLanguage(input).script_code,
    source: "sarvam",
  };
}

export async function transliterateText(input: {
  text: string;
  sourceLanguage: string;
  targetLanguage: string;
}): Promise<TransliterateResult> {
  if (!isSarvamConfigured()) {
    return fallbackTransliterate(input.text, input.sourceLanguage, input.targetLanguage);
  }
  const response = await fetch(`${SARVAM_BASE}/transliterate`, {
    method: "POST",
    headers: sarvamHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      input: input.text,
      source_language_code: input.sourceLanguage,
      target_language_code: input.targetLanguage,
      spoken_form: false,
    }),
  });
  if (!response.ok) {
    return fallbackTransliterate(input.text, input.sourceLanguage, input.targetLanguage);
  }
  const data = (await response.json()) as {
    transliterated_text?: string;
    source_language_code?: string;
  };
  if (!data.transliterated_text) {
    return fallbackTransliterate(input.text, input.sourceLanguage, input.targetLanguage);
  }
  return {
    transliterated_text: data.transliterated_text,
    source_language_code: data.source_language_code || input.sourceLanguage,
    target_language_code: input.targetLanguage,
    source: "sarvam",
  };
}

export async function createClonedVoice(input: {
  file: Blob;
  filename: string;
  name: string;
  language: string;
}): Promise<{
  voice_id: string;
  reference_text: string;
  background_noise_removed: boolean;
  source: "sarvam" | "fallback";
}> {
  if (!isSarvamConfigured()) {
    return {
      voice_id: "fallback-voice",
      reference_text: "Offline demo voice. Add SARVAM_API_KEY to clone a real clip.",
      background_noise_removed: false,
      source: "fallback",
    };
  }
  const form = new FormData();
  form.set("file", input.file, input.filename);
  form.set("name", input.name);
  form.set("language", input.language);
  form.set("remove_background_noise", "true");
  const response = await fetch(`${SARVAM_BASE}/voices/create`, {
    method: "POST",
    headers: sarvamHeaders(),
    body: form,
  });
  if (!response.ok) {
    throw new Error(`Voice create failed (${response.status})`);
  }
  const payload = (await response.json()) as {
    data?: {
      voice_id?: string;
      reference_text?: string;
      background_noise_removed?: boolean;
    };
    voice_id?: string;
    reference_text?: string;
    background_noise_removed?: boolean;
  };
  const data = payload.data ?? payload;
  if (!data.voice_id) {
    throw new Error("Voice create returned no voice_id");
  }
  return {
    voice_id: data.voice_id,
    reference_text: data.reference_text ?? "",
    background_noise_removed: Boolean(data.background_noise_removed),
    source: "sarvam",
  };
}

export async function speakClonedVoice(input: {
  voiceId?: string;
  refAudio?: Blob;
  filename?: string;
  text: string;
  languageCode: string;
}): Promise<{ audio_b64: string; contentType: "audio/mpeg"; source: "sarvam" | "fallback" }> {
  if (!isSarvamConfigured()) {
    return { audio_b64: "", contentType: "audio/mpeg", source: "fallback" };
  }
  const form = new FormData();
  if (input.voiceId) {
    form.set("voice_id", input.voiceId);
  } else if (input.refAudio) {
    form.set("ref_audio", input.refAudio, input.filename ?? "reference.wav");
  }
  form.set("text", input.text);
  form.set("language_code", input.languageCode);
  form.set("output_audio_codec", "mp3");
  const response = await fetch(`${SARVAM_BASE}/voices/clone`, {
    method: "POST",
    headers: sarvamHeaders(),
    body: form,
  });
  if (!response.ok) {
    throw new Error(`Voice clone failed (${response.status})`);
  }
  const data = (await response.json()) as { audio_b64?: string; audio?: string };
  const audio = data.audio_b64 || data.audio || "";
  if (!audio) {
    throw new Error("Voice clone returned no audio");
  }
  return { audio_b64: audio, contentType: "audio/mpeg", source: "sarvam" };
}

async function pollDocJob(jobId: string, timeoutMs = 15_000): Promise<string> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const statusResponse = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/${jobId}/status`, {
      headers: sarvamHeaders(),
    });
    if (!statusResponse.ok) {
      throw new Error(`Doc AI status failed (${statusResponse.status})`);
    }
    const status = (await statusResponse.json()) as { status?: string };
    if (status.status === "completed" || status.status === "partially_completed") {
      const resultsResponse = await fetch(
        `${SARVAM_BASE}/doc-ai/v1/job/${jobId}/results`,
        { headers: sarvamHeaders() },
      );
      if (!resultsResponse.ok) {
        throw new Error(`Doc AI results failed (${resultsResponse.status})`);
      }
      const results = (await resultsResponse.json()) as {
        documents?: Array<{
          pages?: Array<{ blocks?: Array<{ text?: string }> }>;
        }>;
      };
      const markdown = (results.documents ?? [])
        .flatMap((document) => document.pages ?? [])
        .flatMap((page) => page.blocks ?? [])
        .map((block) => block.text?.trim() ?? "")
        .filter(Boolean)
        .join("\n");
      return markdown;
    }
    if (status.status === "failed" || status.status === "rejected") {
      throw new Error(`Doc AI job ${status.status}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error("Doc AI job timed out");
}

async function structureWorkoutMarkdown(markdown: string): Promise<ScanWorkoutResult> {
  const parsed = parseWorkoutMarkdown(markdown);
  if (!isSarvamConfigured()) {
    return parsed;
  }
  try {
    const content = await chatComplete({
      model: "sarvam-105b-conversations",
      temperature: 0.1,
      maxTokens: 700,
      messages: [
        {
          role: "system",
          content:
            'Extract a calisthenics workout. Return ONLY JSON with keys title, exercises. exercises is an array of {name, sets, reps, notes}. Use only the markdown.',
        },
        { role: "user", content: markdown.slice(0, 4000) },
      ],
    });
    const json = extractJsonObject(content);
    const exercises = Array.isArray(json?.exercises)
      ? json.exercises
          .map((entry) => {
            const row = entry as Record<string, unknown>;
            return {
              name: String(row.name ?? "").trim(),
              sets: Math.max(1, Math.round(Number(row.sets ?? 1))),
              reps: Math.max(0, Math.round(Number(row.reps ?? 0))),
              notes: String(row.notes ?? "").trim(),
            };
          })
          .filter((entry) => entry.name)
      : parsed.exercises;
    return {
      title: String(json?.title ?? parsed.title),
      rawMarkdown: markdown,
      exercises: exercises.length > 0 ? exercises : parsed.exercises,
      source: "sarvam-vision",
    };
  } catch {
    return { ...parsed, source: "sarvam-vision" };
  }
}

export async function scanWorkoutDocument(input: {
  file?: Blob;
  filename?: string;
  language: string;
  demo?: boolean;
}): Promise<ScanWorkoutResult> {
  if (input.demo || !input.file) {
    return sampleScanWorkout();
  }
  if (!isSarvamConfigured()) {
    return sampleScanWorkout();
  }
  const form = new FormData();
  form.set("file", input.file, input.filename ?? "workout.jpg");
  form.set("language", input.language);
  form.set("output_format", "md");
  const response = await fetch(`${SARVAM_BASE}/doc-ai/v1/job/parse`, {
    method: "POST",
    headers: sarvamHeaders(),
    body: form,
  });
  if (!response.ok) {
    return sampleScanWorkout();
  }
  const job = (await response.json()) as { job_id?: string };
  if (!job.job_id) {
    return sampleScanWorkout();
  }
  try {
    const markdown = await pollDocJob(job.job_id);
    if (!markdown.trim()) {
      return sampleScanWorkout();
    }
    return structureWorkoutMarkdown(markdown);
  } catch {
    return sampleScanWorkout();
  }
}

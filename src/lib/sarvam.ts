import { prepareTextForSpeech, resolveSpeakerForLanguage } from "@/lib/ttsVoices";

const SARVAM_BASE = "https://api.sarvam.ai";

export class SarvamConfigError extends Error {
  constructor() {
    super("SARVAM_API_KEY is not configured");
    this.name = "SarvamConfigError";
  }
}

export class SarvamApiError extends Error {
  status: number;
  details: string;

  constructor(status: number, details: string) {
    super(`Sarvam API error ${status}`);
    this.name = "SarvamApiError";
    this.status = status;
    this.details = details;
  }
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamConfigError();
  }
  return key;
}

export function isSarvamConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY?.trim());
}

function authHeaders(extra?: HeadersInit): Headers {
  const headers = new Headers(extra);
  headers.set("api-subscription-key", getSarvamApiKey());
  return headers;
}

async function readError(response: Response): Promise<string> {
  const text = await response.text();
  return text.slice(0, 800);
}

export async function transcribeAudio(options: {
  file: Blob;
  filename: string;
  languageCode: string;
}): Promise<{ transcript: string; language_code: string | null }> {
  const form = new FormData();
  form.set("file", options.file, options.filename);
  form.set("model", "saaras:v4");
  form.set("mode", "codemix");
  form.set("language_code", options.languageCode);
  form.set(
    "keyterms",
    JSON.stringify([
      "pull ups",
      "push ups",
      "diamond push-ups",
      "L-sit",
      "muscle-up",
      "handstand",
      "kipping",
      "archer pull-ups",
      "RepQuest",
    ]),
  );

  const response = await fetch(`${SARVAM_BASE}/speech-to-text`, {
    method: "POST",
    headers: authHeaders(),
    body: form,
  });

  if (!response.ok) {
    throw new SarvamApiError(response.status, await readError(response));
  }

  const data = (await response.json()) as {
    transcript?: string;
    language_code?: string | null;
  };

  return {
    transcript: data.transcript?.trim() ?? "",
    language_code: data.language_code ?? null,
  };
}

export async function chatComplete(options: {
  model: "sarvam-105b-conversations" | "sarvam-105b";
  messages: { role: "system" | "user" | "assistant"; content: string }[];
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const body: Record<string, unknown> = {
    model: options.model,
    messages: options.messages,
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens ?? 900,
    response_format: { type: "json_object" },
  };

  if (options.model === "sarvam-105b") {
    body.reasoning_effort = "low";
  }

  const response = await fetch(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new SarvamApiError(response.status, await readError(response));
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  return data.choices?.[0]?.message?.content?.trim() ?? "";
}

const PRIMARY_TTS_MODEL = "bulbul:v4-flash" as const;
const FALLBACK_TTS_MODEL = "bulbul:v3" as const;
const FALLBACK_TTS_SPEAKER = "shubh";

export const TTS_OUTPUT_MIME = "audio/mpeg" as const;

async function requestTts(payload: {
  text: string;
  language_code: string;
  model: string;
  speaker: string;
}): Promise<Response> {
  return fetch(`${SARVAM_BASE}/text-to-speech`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      text: payload.text,
      language_code: payload.language_code,
      model: payload.model,
      speaker: payload.speaker,
      pace: 1.0,
      temperature: 0.65,
      speech_sample_rate: 24000,
      output_audio_codec: "mp3",
      enable_preprocessing: true,
    }),
  });
}

export async function synthesizeSpeech(options: {
  text: string;
  languageCode: string;
  speaker?: string;
}): Promise<{ audioBase64: string; modelUsed: string; mimeType: typeof TTS_OUTPUT_MIME }> {
  const prepared = prepareTextForSpeech(options.text);
  const text = prepared.slice(0, 2400);
  const speaker = resolveSpeakerForLanguage(options.languageCode, options.speaker);

  let response = await requestTts({
    text,
    language_code: options.languageCode,
    model: PRIMARY_TTS_MODEL,
    speaker,
  });
  let modelUsed: string = PRIMARY_TTS_MODEL;

  if (response.status === 400) {
    response = await requestTts({
      text,
      language_code: options.languageCode,
      model: FALLBACK_TTS_MODEL,
      speaker: FALLBACK_TTS_SPEAKER,
    });
    modelUsed = FALLBACK_TTS_MODEL;
  }

  if (!response.ok) {
    throw new SarvamApiError(response.status, await readError(response));
  }

  const data = (await response.json()) as { audios?: string[] };
  const audioBase64 = data.audios?.[0];
  if (!audioBase64) {
    throw new SarvamApiError(502, "Sarvam TTS returned no audio");
  }

  return { audioBase64, modelUsed, mimeType: TTS_OUTPUT_MIME };
}

async function requestTranslate(payload: {
  input: string;
  sourceLanguage: string;
  targetLanguage: string;
  model: "mayura:v1" | "sarvam-translate:v1";
}): Promise<Response> {
  return fetch(`${SARVAM_BASE}/translate`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      input: payload.input.slice(0, payload.model === "mayura:v1" ? 1000 : 2000),
      source_language_code: payload.sourceLanguage,
      target_language_code: payload.targetLanguage,
      model: payload.model,
      mode: "modern-colloquial",
    }),
  });
}

export async function translateText(options: {
  input: string;
  sourceLanguage?: string;
  targetLanguage: string;
}): Promise<{ translatedText: string; sourceLanguage: string; modelUsed: string }> {
  const sourceLanguage = options.sourceLanguage ?? "en-IN";
  let modelUsed: "mayura:v1" | "sarvam-translate:v1" = "mayura:v1";
  let response = await requestTranslate({
    input: options.input,
    sourceLanguage,
    targetLanguage: options.targetLanguage,
    model: modelUsed,
  });

  if (response.status === 400) {
    modelUsed = "sarvam-translate:v1";
    response = await requestTranslate({
      input: options.input,
      sourceLanguage,
      targetLanguage: options.targetLanguage,
      model: modelUsed,
    });
  }

  if (!response.ok) {
    throw new SarvamApiError(response.status, await readError(response));
  }

  const data = (await response.json()) as {
    translated_text?: string;
    source_language_code?: string;
  };
  if (!data.translated_text) {
    throw new SarvamApiError(502, "Sarvam Translate returned no text");
  }

  return {
    translatedText: data.translated_text,
    sourceLanguage: data.source_language_code ?? sourceLanguage,
    modelUsed,
  };
}

export function jsonError(error: unknown): Response {
  if (error instanceof SarvamConfigError) {
    return Response.json(
      { error: "Sarvam is not configured on the server." },
      { status: 503 },
    );
  }
  if (error instanceof SarvamApiError) {
    return Response.json(
      { error: "Sarvam request failed" },
      { status: error.status >= 400 && error.status < 600 ? error.status : 502 },
    );
  }
  return Response.json({ error: "Unexpected server error" }, { status: 500 });
}

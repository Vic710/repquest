"use client";

import { useEffect, useRef, useState } from "react";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

const PRODUCTS = [
  "sarvam-105b",
  "saaras:v4",
  "bulbul:v4-flash",
  "mayura:v1",
  "text-lid",
  "transliterate",
  "sarvam-vision",
  "voices/clone",
] as const;

interface ScanExercise {
  name: string;
  sets: number;
  reps: number;
  notes: string;
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

export function SarvamStudioPanel({
  languageCode: languageCodeProp,
  onRefreshState,
}: {
  languageCode?: LanguageCode;
  onRefreshState?: (state: AthleteSnapshot) => void;
} = {}) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(languageCodeProp ?? "hi-IN");
  const [lidInput, setLidInput] = useState("Bhai, kipping band karo");
  const [lidResult, setLidResult] = useState("");
  const [scriptText, setScriptText] = useState("Bhai, kipping band karo");
  const [scriptNative, setScriptNative] = useState(false);
  const [voiceName, setVoiceName] = useState("Gym buddy");
  const [voiceId, setVoiceId] = useState("");
  const [cloneText, setCloneText] = useState("Dead hang first, then pull. No kipping.");
  const [recording, setRecording] = useState(false);
  const [clip, setClip] = useState<Blob | null>(null);
  const [scan, setScan] = useState<{
    title: string;
    rawMarkdown: string;
    exercises: ScanExercise[];
    source: string;
  } | null>(null);
  const [status, setStatus] = useState("Pick a Sarvam tool and try it.");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (languageCodeProp) setLanguage(languageCodeProp);
  }, [languageCodeProp]);

  async function runLid() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/sarvam/lid", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: lidInput }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as {
        language_code: string;
        script_code: string;
        source: string;
      };
      setLidResult(`${data.language_code} · ${data.script_code} · ${data.source}`);
      if (isLanguageCode(data.language_code)) {
        setLanguage(data.language_code);
      }
      setStatus("Language identified.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "LID failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleScript() {
    setBusy(true);
    setError(null);
    try {
      const target = scriptNative ? "en-IN" : language === "en-IN" ? "hi-IN" : language;
      const source = scriptNative ? language : "en-IN";
      const response = await fetch("/api/sarvam/transliterate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: scriptText,
          source_language_code: source,
          target_language_code: target,
        }),
      });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { transliterated_text: string; source: string };
      setScriptText(data.transliterated_text);
      setScriptNative((value) => !value);
      setStatus(`Script toggled via ${data.source}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Transliteration failed");
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot record audio. Upload a short clip instead.");
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data);
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      setClip(new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" }));
      setRecording(false);
      setStatus("Clip captured. Create the cloned voice next.");
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
    setStatus("Recording… stop after about 10 seconds.");
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  async function createVoice() {
    if (!clip) {
      setError("Record or wait for a clip first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("mode", "create");
      form.set("file", clip, "coach-clip.webm");
      form.set("name", voiceName);
      form.set("language", language);
      const response = await fetch("/api/sarvam/voice-clone", { method: "POST", body: form });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as { voice_id: string; reference_text: string };
      setVoiceId(data.voice_id);
      setStatus(`Voice ready: ${data.voice_id}. ${data.reference_text}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Voice create failed");
    } finally {
      setBusy(false);
    }
  }

  async function speakClone() {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("mode", "speak");
      if (voiceId) form.set("voice_id", voiceId);
      else if (clip) form.set("ref_audio", clip, "coach-clip.webm");
      form.set("text", cloneText);
      form.set("language_code", language);
      const response = await fetch("/api/sarvam/voice-clone", { method: "POST", body: form });
      if (!response.ok) throw new Error(await readError(response));
      const data = (await response.json()) as {
        audio_b64: string;
        contentType: string;
        source: string;
      };
      if (!data.audio_b64) {
        setStatus("Clone speak needs SARVAM_API_KEY. Offline demo stayed silent.");
        return;
      }
      const binary = atob(data.audio_b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: data.contentType }));
      if (audioRef.current) {
        audioRef.current.src = url;
        await audioRef.current.play().catch(() => undefined);
      }
      setStatus(`Cloned coach spoke via ${data.source}.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Clone speak failed");
    } finally {
      setBusy(false);
    }
  }

  async function scanSample() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/sarvam/scan-workout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demo: true, language }),
      });
      if (!response.ok) throw new Error(await readError(response));
      setScan(await response.json());
      setStatus("Sample gym whiteboard extracted.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function scanFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("language", language);
      const response = await fetch("/api/sarvam/scan-workout", { method: "POST", body: form });
      if (!response.ok) throw new Error(await readError(response));
      setScan(await response.json());
      setStatus("Workout scan complete.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Scan failed");
    } finally {
      setBusy(false);
    }
  }

  async function logExtractedSets() {
    if (!scan) return;
    setBusy(true);
    setError(null);
    try {
      let latestState: AthleteSnapshot | null = null;
      for (const exercise of scan.exercises) {
        const response = await fetch("/api/logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            exerciseName: exercise.name,
            reps: exercise.reps,
            sets: exercise.sets,
            source: "manual",
            transcript: exercise.notes,
            languageCode: language,
          }),
        });
        if (!response.ok) throw new Error(await readError(response));
        const payload = (await response.json()) as { state: AthleteSnapshot };
        latestState = payload.state;
      }
      if (latestState) {
        onRefreshState?.(latestState);
      }
      setStatus(`Logged ${scan.exercises.length} extracted exercises to SQLite.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not log extracted sets");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-3 overflow-x-hidden text-[#f4f7fb]">
      <section className="rq-card rounded-[28px] p-4">
        <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Sarvam AI</p>
        <h1 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
          8 Sarvam AI Products Powered
        </h1>
        <div className="mt-3 flex flex-wrap gap-2">
          {PRODUCTS.map((product) => (
            <span
              key={product}
              className="rounded-full border border-[#b8ff2c]/30 bg-[#b8ff2c]/10 px-3 py-1 text-xs font-semibold"
            >
              {product}
            </span>
          ))}
        </div>
      </section>

      <label className="text-sm text-[#93a0b5]" htmlFor="studio-language">
        Studio language
      </label>
      <select
        id="studio-language"
        value={language}
        onChange={(event) => {
          const next = event.target.value;
          if (isLanguageCode(next)) setLanguage(next);
        }}
        className="min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
      >
        {LANGUAGES.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>

      <section className="rq-card rounded-[28px] p-4">
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl">Auto Language ID</h2>
        <textarea
          value={lidInput}
          onChange={(event) => setLidInput(event.target.value)}
          className="mt-2 min-h-[88px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 py-2 text-base"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void runLid()}
          className="mt-2 min-h-[44px] w-full rounded-full bg-[#b8ff2c] px-4 text-sm font-bold text-[#090c12]"
        >
          Detect language
        </button>
        {lidResult ? <p className="mt-2 text-sm text-[#93a0b5]">{lidResult}</p> : null}
      </section>

      <section className="rq-card rounded-[28px] p-4">
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl">1-tap Script Toggle</h2>
        <p className="mt-2 rounded-2xl bg-white/5 px-3 py-3 text-base">{scriptText}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void toggleScript()}
          className="mt-2 min-h-[44px] w-full rounded-full border border-white/15 px-4 text-sm font-bold"
        >
          {scriptNative ? "Romanized Hinglish" : "Native Indic Script"}
        </button>
      </section>

      <section className="rq-card rounded-[28px] p-4">
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl">Clone your coach voice</h2>
        <input
          value={voiceName}
          onChange={(event) => setVoiceName(event.target.value)}
          className="mt-2 min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
          aria-label="Voice name"
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void (recording ? stopRecording() : startRecording())}
            className="min-h-[44px] rounded-full bg-[#b8ff2c] px-4 text-sm font-bold text-[#090c12]"
          >
            {recording ? "Stop recording" : "Record 10s clip"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void createVoice()}
            className="min-h-[44px] rounded-full border border-white/15 px-4 text-sm font-bold"
          >
            Create voice
          </button>
        </div>
        <textarea
          value={cloneText}
          onChange={(event) => setCloneText(event.target.value)}
          className="mt-2 min-h-[72px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 py-2 text-base"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void speakClone()}
          className="mt-2 min-h-[44px] w-full rounded-full border border-[#b8ff2c]/40 px-4 text-sm font-bold text-[#b8ff2c]"
        >
          Speak in cloned voice
        </button>
        <audio ref={audioRef} className="mt-3 w-full" controls preload="none">
          Cloned coach audio
        </audio>
      </section>

      <section className="rq-card rounded-[28px] p-4">
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl">Scan workout photo</h2>
        <input
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          className="mt-2 min-h-[44px] w-full text-base"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void scanFile(file);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void scanSample()}
          className="mt-2 min-h-[44px] w-full rounded-full bg-[#b8ff2c] px-4 text-sm font-bold text-[#090c12]"
        >
          Try Sample Gym Whiteboard
        </button>
        {scan ? (
          <div className="mt-3 space-y-2">
            <p className="text-sm font-semibold">{scan.title}</p>
            <ul className="space-y-1 text-sm text-[#93a0b5]">
              {scan.exercises.map((exercise) => (
                <li key={`${exercise.name}-${exercise.sets}`}>
                  {exercise.name} · {exercise.sets}×{exercise.reps}
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={busy}
              onClick={() => void logExtractedSets()}
              className="min-h-[44px] w-full rounded-full border border-white/15 px-4 text-sm font-bold"
            >
              Log Extracted Sets
            </button>
          </div>
        ) : null}
      </section>

      <p className="px-1 text-sm text-[#93a0b5]" aria-live="polite">
        {status}
      </p>
      {error ? (
        <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          {error}
        </p>
      ) : null}
    </div>
  );
}

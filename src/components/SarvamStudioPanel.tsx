"use client";

import { useEffect, useRef, useState } from "react";
import type { AthleteSnapshot } from "@/lib/athlete-state";
import { sessionFromScan, type ActiveWorkoutSession } from "@/lib/activeWorkout";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";
import type { LanguageCode } from "@/lib/types";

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
  onStartWorkout,
}: {
  languageCode?: LanguageCode;
  onRefreshState?: (state: AthleteSnapshot) => void;
  onStartWorkout?: (session: ActiveWorkoutSession) => void;
} = {}) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAudioUrlRef = useRef<string | null>(null);
  const [language, setLanguage] = useState<LanguageCode>(languageCodeProp ?? "hi-IN");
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
  const [status, setStatus] = useState("Scan a whiteboard or clone your coach voice.");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (languageCodeProp) setLanguage(languageCodeProp);
  }, [languageCodeProp]);

  useEffect(() => {
    return () => {
      if (previewAudioUrlRef.current) {
        URL.revokeObjectURL(previewAudioUrlRef.current);
        previewAudioUrlRef.current = null;
      }
    };
  }, []);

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
    setStatus("Recording… stop after about 10–15 seconds.");
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  async function createVoice() {
    if (!clip) {
      setError("Record or upload a clip first.");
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
      setStatus(`Coach voice ready: ${data.voice_id}`);
      const { saveClonedVoicePrefs } = await import("@/lib/clonedVoice");
      saveClonedVoicePrefs({
        voiceId: data.voice_id,
        voiceName: voiceName.trim() || "My Coach",
        enabled: true,
      });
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
        setStatus("Clone speak needs SARVAM_API_KEY on the server.");
        return;
      }
      const binary = atob(data.audio_b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      if (previewAudioUrlRef.current) {
        URL.revokeObjectURL(previewAudioUrlRef.current);
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: data.contentType }));
      previewAudioUrlRef.current = url;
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
      setStatus(`Logged ${scan.exercises.length} extracted exercises.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not log extracted sets");
    } finally {
      setBusy(false);
    }
  }

  function startScannedWorkout() {
    if (!scan) return;
    const session = sessionFromScan(scan.title || "Scanned workout", scan.exercises, language);
    onStartWorkout?.(session);
    setStatus("Launching active workout player…");
  }

  return (
    <div className="flex w-full flex-col gap-3 overflow-x-hidden text-[#f4f7fb]">
      <section className="rq-card rounded-[28px] p-4">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">Tools</p>
        <h1 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
          Vision scan & coach voice
        </h1>
        <p className="mt-2 text-sm text-[#94A0B4]">
          Scan a workout board or clone your coach voice. Change training language anytime from the header while you
          log sets.
        </p>
      </section>

      <label className="text-sm text-[#94A0B4]" htmlFor="studio-language">
        Tool language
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
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl">Whiteboard & PDF workout scanner</h2>
        <p className="mt-1 text-sm text-[#94A0B4]">
          Upload a gym whiteboard photo or PDF, or try the sample board.
        </p>
        <input
          type="file"
          accept="image/png,image/jpeg,application/pdf"
          className="mt-3 min-h-[44px] w-full text-base"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void scanFile(file);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void scanSample()}
          className="mt-2 min-h-[44px] w-full rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10]"
        >
          Try sample gym whiteboard
        </button>
        {scan ? (
          <div className="mt-3 space-y-2">
            <p className="text-sm font-semibold">{scan.title}</p>
            <ul className="space-y-1 text-sm text-[#94A0B4]">
              {scan.exercises.map((exercise) => (
                <li key={`${exercise.name}-${exercise.sets}`}>
                  {exercise.name} · {exercise.sets}×{exercise.reps}
                </li>
              ))}
            </ul>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy || !onStartWorkout}
                onClick={startScannedWorkout}
                className="min-h-[44px] rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10] disabled:opacity-50"
              >
                Start scanned workout
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void logExtractedSets()}
                className="min-h-[44px] rounded-full border border-white/15 px-4 text-sm font-bold"
              >
                Log all sets
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <section id="voice-clone-studio" className="rq-card rounded-[28px] p-4">
        <h2 className="font-[family-name:var(--font-bebas)] text-3xl">Custom coach voice cloner</h2>
        <p className="mt-1 text-sm text-[#94A0B4]">
          Record or upload a 10–15s clip to clone your coach for mid-set cues.
        </p>
        <input
          value={voiceName}
          onChange={(event) => setVoiceName(event.target.value)}
          className="mt-3 min-h-[44px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
          aria-label="Voice name"
          placeholder="Voice name"
        />
        <input
          type="file"
          accept="audio/*"
          className="mt-2 min-h-[44px] w-full text-base"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) {
              setClip(file);
              setStatus("Clip ready. Create the cloned voice.");
            }
          }}
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => void (recording ? stopRecording() : startRecording())}
            className="min-h-[44px] rounded-full bg-[#C8F135] px-4 text-sm font-bold text-[#0A0C10]"
          >
            {recording ? "Stop recording" : "Record clip"}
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
          aria-label="Phrase for cloned voice"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void speakClone()}
          className="mt-2 min-h-[44px] w-full rounded-full border border-[#C8F135]/40 px-4 text-sm font-bold text-[#C8F135]"
        >
          Preview cloned coach
        </button>
        <audio ref={audioRef} className="mt-3 w-full" controls preload="none">
          Cloned coach audio
        </audio>
      </section>

      <p className="px-1 text-center text-xs text-[#5c677a]" aria-live="polite">
        Powered by Sarvam AI: Sarvam-105B · Saaras v4 · Bulbul v4 · Mayura · Vision · Voice Clone · LID ·
        Transliterate
      </p>
      <p className="px-1 text-sm text-[#94A0B4]">{status}</p>
      {error ? (
        <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          {error}
        </p>
      ) : null}
    </div>
  );
}
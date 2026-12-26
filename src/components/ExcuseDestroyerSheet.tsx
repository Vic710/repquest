"use client";

import { useEffect, useRef, useState } from "react";
import { MicIcon, StopIcon, XIcon } from "@/components/Icons";
import {
  EXCUSE_PRESET_CHIPS,
  activeSessionFromMicroQuest,
  excusePatternLabel,
  microQuestTargetLine,
  microQuestTitle,
  type ExcuseDestroyerResponse,
  type ExcusePattern,
} from "@/lib/excuseDestroyer";
import type { ActiveWorkoutSession } from "@/lib/activeWorkout";
import type { LanguageCode, SttResponse, TtsResponse } from "@/lib/types";
import type { CoachPersona } from "@/lib/userProfile";

export function ExcuseDestroyerSheet({
  open,
  onClose,
  languageCode,
  coachPersona,
  onStartMicroQuest,
}: {
  open: boolean;
  onClose: () => void;
  languageCode: LanguageCode;
  coachPersona: CoachPersona;
  onStartMicroQuest: (session: ActiveWorkoutSession) => void;
}) {
  const [excuse, setExcuse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ExcuseDestroyerResponse | null>(null);
  const [scriptAlt, setScriptAlt] = useState<string | null>(null);
  const [scriptOn, setScriptOn] = useState(false);
  const [recording, setRecording] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastSpokenRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      setExcuse("");
      setResult(null);
      setError(null);
      setScriptAlt(null);
      setScriptOn(false);
      lastSpokenRef.current = null;
    }
  }, [open]);

  async function playSpoken(text: string) {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language_code: languageCode }),
    });
    const data = (await response.json()) as TtsResponse & { error?: string };
    if (!response.ok) throw new Error(data.error ?? "TTS failed");
    const binary = atob(data.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setSpeaking(false);
    setSpeaking(true);
    await audio.play();
  }

  useEffect(() => {
    if (!result?.spokenReply || lastSpokenRef.current === result.spokenReply) return;
    lastSpokenRef.current = result.spokenReply;
    void playSpoken(result.spokenReply).catch(() => setSpeaking(false));
  }, [result]);

  async function destroyExcuse(
    text: string,
    patternHint?: ExcusePattern,
    lang?: LanguageCode,
  ) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    setScriptAlt(null);
    try {
      const response = await fetch("/api/excuse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          excuse: trimmed,
          languageCode: lang ?? languageCode,
          persona: coachPersona,
          patternHint,
        }),
      });
      const data = (await response.json()) as ExcuseDestroyerResponse & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Could not destroy that excuse.");
      setResult(data);
      setExcuse(trimmed);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not destroy that excuse.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleScript() {
    if (!result) return;
    if (scriptOn) {
      setScriptOn(false);
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/sarvam/transliterate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: result.reframe,
          source_language_code: "en-IN",
          target_language_code: "hi-IN",
        }),
      });
      if (response.ok) {
        const data = (await response.json()) as { output?: string };
        setScriptAlt(data.output ?? result.reframe);
        setScriptOn(true);
        return;
      }
      const tr = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: result.reframe,
          target_language_code: "hi-IN",
        }),
      });
      const trData = (await tr.json()) as { translated_text?: string };
      setScriptAlt(trData.translated_text ?? result.reframe);
      setScriptOn(true);
    } catch {
      setScriptAlt(result.reframe);
      setScriptOn(true);
    } finally {
      setBusy(false);
    }
  }

  async function toggleMic() {
    if (recording) {
      mediaRef.current?.stop();
      setRecording(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const form = new FormData();
        form.set("file", blob, "excuse.webm");
        form.set("language_code", languageCode);
        setBusy(true);
        void fetch("/api/stt", { method: "POST", body: form })
          .then(async (sttRes) => {
            const sttData = (await sttRes.json()) as SttResponse & { error?: string };
            if (!sttRes.ok) throw new Error(sttData.error ?? "STT failed");
            let lang: LanguageCode = languageCode;
            const lidRes = await fetch("/api/sarvam/lid", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ input: sttData.transcript }),
            });
            if (lidRes.ok) {
              const lid = (await lidRes.json()) as { language_code?: string };
              if (lid.language_code === "hi-IN" || lid.language_code === "en-IN") {
                lang = lid.language_code as LanguageCode;
              }
            }
            setExcuse(sttData.transcript);
            await destroyExcuse(sttData.transcript, undefined, lang);
          })
          .catch((caught: unknown) => {
            setError(caught instanceof Error ? caught.message : "Could not hear that.");
            setBusy(false);
          });
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone permission is needed for Say it.");
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto overflow-x-hidden rounded-t-3xl border border-white/[0.08] bg-[#0A0B0E] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-2xl sm:rounded-3xl"
        role="dialog"
        aria-labelledby="excuse-destroyer-title"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#94A0B4]">
              Excuse Destroyer
            </p>
            <h2 id="excuse-destroyer-title" className="text-lg font-semibold text-[#F4F6F8]">
              What&apos;s the excuse today?
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.08]"
            aria-label="Close"
          >
            <XIcon size={18} />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {EXCUSE_PRESET_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={busy}
              onClick={() => {
                setExcuse(chip.label);
                void destroyExcuse(chip.label, chip.pattern, chip.languageCode);
              }}
              className="min-h-[44px] rounded-full border border-white/[0.08] bg-white/[0.04] px-3 text-sm font-medium text-[#e2e8f0] disabled:opacity-50"
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            value={excuse}
            onChange={(event) => setExcuse(event.target.value)}
            placeholder="Type your excuse"
            className="min-h-[48px] flex-1 rounded-xl border border-white/[0.08] bg-[#12151C] px-4 text-base text-[#F4F6F8] outline-none focus:border-[#C8F135]/50"
          />
          <button
            type="button"
            onClick={() => void toggleMic()}
            className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-white/[0.08]"
            aria-label={recording ? "Stop recording" : "Say it"}
          >
            {recording ? <StopIcon size={18} /> : <MicIcon size={18} />}
          </button>
          <button
            type="button"
            disabled={busy || !excuse.trim()}
            onClick={() => void destroyExcuse(excuse)}
            className="min-h-[48px] rounded-xl bg-[#C8F135] px-4 text-sm font-bold text-[#0A0B0E] disabled:opacity-50"
          >
            Go
          </button>
        </div>

        {error ? (
          <p className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        ) : null}

        {result ? (
          <div className="mt-4 space-y-3">
            <span className="inline-flex rounded-full border border-[#C8F135]/30 bg-[#C8F135]/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#C8F135]">
              {excusePatternLabel(result.pattern)}
            </span>
            <p className="text-sm leading-relaxed text-[#d7dee8]">
              {scriptOn && scriptAlt ? scriptAlt : result.reframe}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void toggleScript()}
                className="min-h-[44px] rounded-full border border-white/[0.08] px-3 text-xs font-semibold"
              >
                {scriptOn ? "Latin script" : "Script toggle"}
              </button>
              <button
                type="button"
                disabled={busy || speaking}
                onClick={() => void playSpoken(result.spokenReply)}
                className="min-h-[44px] rounded-full border border-[#C8F135]/40 px-3 text-xs font-semibold text-[#C8F135]"
              >
                {speaking ? "Playing" : "Replay voice"}
              </button>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#12151C] p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#94A0B4]">
                2-minute micro-quest
              </p>
              <p className="mt-1 font-semibold text-[#F4F6F8]">
                {microQuestTitle(result.microQuest)}
              </p>
              <p className="mt-1 text-sm text-[#94A0B4]">
                {microQuestTargetLine(result.microQuest)}
              </p>
              <p className="mt-1 text-xs text-[#94A0B4]">{result.microQuest.label}</p>
              <button
                type="button"
                onClick={() => {
                  onStartMicroQuest(
                    activeSessionFromMicroQuest(result.microQuest, languageCode),
                  );
                  onClose();
                }}
                className="mt-3 min-h-[48px] w-full rounded-xl bg-[#C8F135] text-sm font-bold text-[#0A0B0E]"
              >
                Start 2-min version
              </button>
            </div>
            <p className="text-[11px] text-[#94A0B4]">
              Source · {result.source === "sarvam" ? "Sarvam 105B" : "Local coach fallback"}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
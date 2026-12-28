"use client";

import { CoachThinkingIndicator } from "@/components/CoachThinkingIndicator";
import { MicIcon, StopIcon } from "@/components/Icons";
import { dedupeSourceChipsByName } from "@/lib/sourceChipDedupe";
import { useEffect, useRef, useState } from "react";
import type { LanguageCode, SttResponse, TtsResponse } from "@/lib/types";

const POPULAR_DOUBTS = [
  "Wrists hurt on handstand?",
  "How to stop kipping on pull-ups?",
  "Best progression for first muscle-up?",
];

interface Citation {
  id: string;
  name: string;
  category: string;
  reason: string;
}

interface DoubtResult {
  answer: string;
  citations: Citation[];
  suggestedDrill: string;
  spokenScript: string;
  model: string;
}

export function DoubtSolverPanel({
  language,
  initialQuestion,
}: {
  language: LanguageCode;
  initialQuestion?: string | null;
}) {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialQuestion?.trim()) {
      setQuestion(initialQuestion.trim());
    }
  }, [initialQuestion]);

  useEffect(() => {
    return () => {
      if (answerAudioUrlRef.current) {
        URL.revokeObjectURL(answerAudioUrlRef.current);
        answerAudioUrlRef.current = null;
      }
    };
  }, []);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DoubtResult | null>(null);
  const [playing, setPlaying] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const answerAudioUrlRef = useRef<string | null>(null);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/doubt-solver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, language }),
      });
      const data = (await response.json()) as DoubtResult & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Could not solve that doubt.");
      }
      setResult({
        ...data,
        citations: dedupeSourceChipsByName(data.citations ?? []),
      });
      setQuestion(trimmed);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not solve that doubt.");
    } finally {
      setBusy(false);
    }
  }

  async function hearAnswer() {
    if (!result?.spokenScript) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: result.spokenScript, language_code: language }),
      });
      const data = (await response.json()) as TtsResponse & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Could not speak the answer.");
      }
      const binary = atob(data.audioBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
      if (answerAudioUrlRef.current) {
        URL.revokeObjectURL(answerAudioUrlRef.current);
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: "audio/wav" }));
      answerAudioUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setPlaying(false);
      setPlaying(true);
      await audio.play();
    } catch (caught) {
      setPlaying(false);
      setError(caught instanceof Error ? caught.message : "Could not speak the answer.");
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
        form.set("file", blob, "doubt.webm");
        form.set("language_code", language);
        setBusy(true);
        void fetch("/api/stt", { method: "POST", body: form })
          .then(async (response) => {
            const data = (await response.json()) as SttResponse & { error?: string };
            if (!response.ok) throw new Error(data.error || "Could not hear that question.");
            setQuestion(data.transcript);
            await ask(data.transcript);
          })
          .catch((caught: unknown) => {
            setError(caught instanceof Error ? caught.message : "Could not hear that question.");
            setBusy(false);
          });
      };
      mediaRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setError("Microphone permission is needed to ask by voice.");
    }
  }

  return (
    <section className="rq-card mb-5 overflow-x-hidden rounded-2xl p-4">
      <p className="text-xs uppercase tracking-[0.24em] text-[#ea580c]">Ask Coach / Doubt Solver</p>
      <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl">Grounded calisthenics answers</h2>
      <div className="rq-pill-scroll mt-3">
        {POPULAR_DOUBTS.map((doubt) => (
          <button
            key={doubt}
            type="button"
            onClick={() => void ask(doubt)}
            className="min-h-[44px] shrink-0 rounded-full border border-[#ea580c]/25 bg-[#ea580c]/10 px-3 py-2 text-xs text-[#fdba74]"
          >
            {doubt}
          </button>
        ))}
      </div>
      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void ask(question);
        }}
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          aria-label="Ask a form or progression doubt"
          placeholder="Ask a form or progression doubt"
          className="min-h-[44px] flex-1 rounded-2xl border border-white/10 bg-[#191918] px-4 py-2 text-base outline-none focus:border-[#ea580c]"
        />
        <button
          type="button"
          onClick={() => void toggleMic()}
          className="min-h-[44px] min-w-[44px] rounded-2xl border border-white/15 px-3 text-sm"
          aria-label={recording ? "Stop voice question" : "Ask by voice"}
        >
          {recording ? <StopIcon size={18} /> : <MicIcon size={18} />}
        </button>
        <button
          type="submit"
          disabled={busy || !question.trim()}
          className="min-h-[44px] rounded-2xl bg-[#ea580c] px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
        >
          {busy ? "Thinking…" : "Ask Coach"}
        </button>
      </form>
      {busy && !result ? (
        <div className="mt-3">
          <CoachThinkingIndicator />
        </div>
      ) : null}
      {error ? (
        <p className="mt-3 rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      ) : null}
      {result ? (
        <div className="mt-3 space-y-3">
          <p className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm leading-6 text-emerald-50">
            {result.answer}
          </p>
          <p className="text-xs text-[#9b9993]">Suggested drill · {result.suggestedDrill}</p>
          <div className="rq-pill-scroll">
            {result.citations.map((citation) => (
              <button
                key={citation.id}
                type="button"
                title={citation.reason}
                onClick={() => setQuestion(`${citation.name}: ${citation.reason}`)}
                className="min-h-[44px] shrink-0 rounded-full border border-white/15 bg-white/5 px-3 py-2 text-xs text-[#fdba74]"
              >
                {citation.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void hearAnswer()}
            className="min-h-[44px] rounded-full border border-[#ea580c]/40 px-4 py-2 text-sm font-semibold text-[#ea580c] disabled:opacity-50"
          >
            {playing ? "Playing answer" : "Hear answer"}
          </button>
        </div>
      ) : null}
    </section>
  );
}

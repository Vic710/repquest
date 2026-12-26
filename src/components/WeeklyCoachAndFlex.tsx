"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LANGUAGES, isLanguageCode } from "@/lib/languages";
import type { LanguageCode, TtsResponse } from "@/lib/types";
import {
  computeWeeklyBossQuests,
  type WeeklyQuestCard,
} from "@/lib/weeklyQuests";

interface WeeklyStatsSummary {
  setsThisWeek: number;
  repsThisWeek: number;
  formChecksThisWeek: number;
  bestFormScore: number;
  currentStreak: number;
  completedPlanDaysCount: number;
  prsThisWeek: number;
  topPrLabel: string;
  questsCleared: number;
  rank: string;
  streakFreezes: number;
  displayName: string;
  goal: string;
  xp: number;
}

interface WeeklyReviewResponse {
  reviewText: string;
  languageCode: LanguageCode;
  model: string;
  statsSummary: WeeklyStatsSummary;
}

interface WeeklySnapshotResponse {
  statsSummary: WeeklyStatsSummary;
  quests: WeeklyQuestCard[];
  languageCode: LanguageCode;
}

const EMPTY_STATS: WeeklyStatsSummary = {
  setsThisWeek: 0,
  repsThisWeek: 0,
  formChecksThisWeek: 0,
  bestFormScore: 0,
  currentStreak: 0,
  completedPlanDaysCount: 0,
  prsThisWeek: 0,
  topPrLabel: "No PR yet",
  questsCleared: 0,
  rank: "Iron Initiate",
  streakFreezes: 0,
  displayName: "Athlete",
  goal: "first_pullup",
  xp: 980,
};

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

async function readError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as { error?: string };
    return data.error ?? `Request failed (${response.status})`;
  } catch {
    return `Request failed (${response.status})`;
  }
}

function drawFlexCard(
  canvas: HTMLCanvasElement,
  stats: WeeklyStatsSummary,
  quests: WeeklyQuestCard[],
) {
  const width = 1080;
  const height = 1350;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#07140f");
  gradient.addColorStop(0.55, "#090c12");
  gradient.addColorStop(1, "#1a1408");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(184, 255, 44, 0.35)";
  ctx.lineWidth = 8;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  ctx.fillStyle = "#b8ff2c";
  ctx.font = "700 42px Outfit, sans-serif";
  ctx.fillText("REPQUEST", 80, 120);

  ctx.fillStyle = "#f4f7fb";
  ctx.font = "700 78px Bebas Neue, Outfit, sans-serif";
  ctx.fillText(stats.displayName.toUpperCase(), 80, 220);

  ctx.fillStyle = "#f5c542";
  ctx.font = "600 36px Outfit, sans-serif";
  ctx.fillText(stats.rank, 80, 275);

  const tiles: Array<[string, string]> = [
    ["STREAK", `${stats.currentStreak} ${stats.currentStreak === 1 ? "day" : "days"}`],
    ["FREEZE SHIELD", stats.streakFreezes > 0 ? `${stats.streakFreezes} armed` : "None"],
    ["TOP PR", stats.topPrLabel],
    ["7-DAY SETS", String(stats.setsThisWeek)],
    ["QUESTS CLEARED", `${stats.questsCleared}/4`],
    ["BEST FORM", `${Math.round(stats.bestFormScore)}`],
  ];

  tiles.forEach((tile, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = 80 + col * 470;
    const y = 340 + row * 200;
    ctx.fillStyle = "rgba(18, 23, 34, 0.92)";
    ctx.fillRect(x, y, 430, 170);
    ctx.strokeStyle = "rgba(245, 197, 66, 0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, 430, 170);
    ctx.fillStyle = "#93a0b5";
    ctx.font = "600 24px Outfit, sans-serif";
    ctx.fillText(tile[0], x + 28, y + 52);
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "700 40px Outfit, sans-serif";
    ctx.fillText(tile[1].slice(0, 22), x + 28, y + 112);
  });

  ctx.fillStyle = "#b8ff2c";
  ctx.font = "600 28px Outfit, sans-serif";
  const cleared = quests
    .filter((quest) => quest.completed)
    .map((quest) => quest.title)
    .join(" · ");
  ctx.fillText(cleared || "Weekly Boss Quests still open", 80, 1000);

  ctx.fillStyle = "#93a0b5";
  ctx.font = "500 26px Outfit, sans-serif";
  ctx.fillText("Duolingo for calisthenics · Sarvam AI", 80, 1240);
}

export function WeeklyCoachAndFlex({
  languageCode,
  embedded = false,
}: {
  languageCode?: LanguageCode;
  embedded?: boolean;
} = {}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [stats, setStats] = useState<WeeklyStatsSummary>(EMPTY_STATS);
  const [quests, setQuests] = useState<WeeklyQuestCard[]>(() =>
    computeWeeklyBossQuests(EMPTY_STATS),
  );
  const [language, setLanguage] = useState<LanguageCode>(languageCode ?? "en-IN");
  const [reviewText, setReviewText] = useState("");
  const [reviewModel, setReviewModel] = useState("");
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Loading this week's quests…");
  const [error, setError] = useState<string | null>(null);
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);

  const paintCard = useCallback(
    (nextStats: WeeklyStatsSummary, nextQuests: WeeklyQuestCard[]) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }
      const paint = () => drawFlexCard(canvas, nextStats, nextQuests);
      if (typeof document !== "undefined" && document.fonts?.ready) {
        void document.fonts.ready.then(paint);
        return;
      }
      paint();
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/api/weekly-review")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(await readError(response));
        }
        return (await response.json()) as WeeklySnapshotResponse;
      })
      .then((data) => {
        if (cancelled) return;
        setStats(data.statsSummary);
        setQuests(data.quests);
        if (!languageCode && isLanguageCode(data.languageCode)) {
          setLanguage(data.languageCode);
        }
        setStatus("Weekly Boss Quests ready.");
        paintCard(data.statsSummary, data.quests);
      })
      .catch((caught: unknown) => {
        if (cancelled) return;
        const message = caught instanceof Error ? caught.message : "Could not load weekly quests";
        setError(message);
        setStatus("Weekly quests unavailable.");
      });
    return () => {
      cancelled = true;
    };
  }, [languageCode, paintCard]);

  useEffect(() => {
    paintCard(stats, quests);
  }, [paintCard, stats, quests]);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  async function playReviewAudio(text: string, languageCode: LanguageCode) {
    const ttsResponse = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: text.slice(0, 400),
        language_code: languageCode,
      }),
    });
    if (!ttsResponse.ok) {
      throw new Error(await readError(ttsResponse));
    }
    const ttsData = (await ttsResponse.json()) as TtsResponse;
    const binary = atob(ttsData.audioBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: ttsData.mimeType || "audio/wav" });
    const url = URL.createObjectURL(blob);
    setAudioUrl((previous) => {
      if (previous) URL.revokeObjectURL(previous);
      return url;
    });
    const audio = audioRef.current;
    if (audio) {
      audio.src = url;
      try {
        await audio.play();
      } catch {
        // Autoplay can be blocked; the inline player still lets the athlete tap play.
      }
    }
  }

  async function hearWeeklyCheckIn() {
    setBusy(true);
    setError(null);
    setStatus("Asking Sarvam for your weekly check-in…");
    try {
      const response = await fetch("/api/weekly-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ languageCode: language }),
      });
      if (!response.ok) {
        throw new Error(await readError(response));
      }
      const data = (await response.json()) as WeeklyReviewResponse;
      setReviewText(data.reviewText);
      setReviewModel(data.model);
      setStats(data.statsSummary);
      const nextQuests = computeWeeklyBossQuests(data.statsSummary);
      setQuests(nextQuests);
      setStatus("Weekly check-in ready. Playing Bulbul…");
      try {
        await playReviewAudio(data.reviewText, data.languageCode);
        setStatus("Coach is speaking your real weekly progress.");
      } catch {
        setStatus("Review ready. Bulbul audio needs SARVAM_API_KEY on the server.");
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Weekly review failed";
      setError(message);
      setStatus("Weekly check-in failed.");
    } finally {
      setBusy(false);
    }
  }

  function downloadFlexCard() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    paintCard(stats, quests);
    const link = document.createElement("a");
    link.download = "repquest-flex-card.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
    setError(null);
    setStatus("Flex card downloaded.");
  }

  async function shareFlexCard() {
    const canvas = canvasRef.current;
    if (!canvas || typeof navigator.share !== "function") {
      downloadFlexCard();
      return;
    }
    paintCard(stats, quests);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) {
      downloadFlexCard();
      return;
    }
    const file = new File([blob], "repquest-flex-card.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "RepQuest Flex Card",
          text: `${stats.displayName} · ${stats.rank} · ${stats.currentStreak}-day streak`,
        });
        setError(null);
        setStatus("Flex card shared.");
        return;
      }
      await navigator.share({
        title: "RepQuest Flex Card",
        text: `${stats.displayName} · ${stats.rank} · ${stats.currentStreak}-day streak`,
      });
      setError(null);
      setStatus("Flex card shared.");
    } catch {
      downloadFlexCard();
    }
  }

  return (
    <section
      className={`flex w-full flex-col gap-3 overflow-x-hidden text-[#f4f7fb] ${
        embedded ? "" : "mx-auto max-w-[390px] px-3 py-4 md:max-w-3xl"
      }`}
    >
      <header className="rq-card rounded-[28px] p-4">
        <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">Weekly loop</p>
        {embedded ? (
          <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
            Boss Quests & Flex
          </h2>
        ) : (
          <h1 className="mt-1 font-[family-name:var(--font-bebas)] text-4xl leading-none">
            Boss Quests & Flex
          </h1>
        )}
        <p className="mt-2 text-sm text-[#93a0b5]">
          Clear this week&apos;s bosses, hear a Sarvam check-in, then download a PR card.
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {quests.map((quest) => (
          <article key={quest.id} className="rq-card rounded-[24px] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold">
                  <span aria-hidden="true">{quest.badgeEmoji} </span>
                  {quest.title}
                </p>
                <p className="mt-1 text-sm text-[#93a0b5]">{quest.subtitle}</p>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap rounded-full px-2 py-1 text-xs font-bold ${
                  quest.completed
                    ? "bg-[#b8ff2c] text-[#090c12]"
                    : "border border-white/10 text-[#93a0b5]"
                }`}
              >
                {quest.completed ? "✓ Cleared" : `+${quest.rewardXp} XP`}
              </span>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs text-[#93a0b5]">
              <span>
                {quest.current}/{quest.target}
              </span>
              <span>{quest.percent}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full bg-gradient-to-r from-[#b8ff2c] to-emerald-400 ${
                  reducedMotion ? "" : "transition-all duration-700"
                }`}
                style={{ width: `${quest.percent}%` }}
              />
            </div>
          </article>
        ))}
      </div>

      <article className="rq-card rq-glow rounded-[28px] p-4">
        <p className="text-xs uppercase tracking-[0.24em] text-[#b8ff2c]">
          Sarvam AI Weekly Check-In
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-none">
          Hear my weekly AI check-in
        </h2>
        <label
          className="mt-3 block text-sm text-[#93a0b5]"
          htmlFor={embedded ? "weekly-language-embedded" : "weekly-language"}
        >
          Coach language
        </label>
        <select
          id={embedded ? "weekly-language-embedded" : "weekly-language"}
          value={language}
          onChange={(event) => {
            const next = event.target.value;
            if (isLanguageCode(next)) setLanguage(next);
          }}
          className="mt-1 min-h-[48px] w-full rounded-2xl border border-white/10 bg-[#0b1018] px-3 text-base"
        >
          {LANGUAGES.map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void hearWeeklyCheckIn()}
          disabled={busy}
          className="mt-3 min-h-[48px] w-full rounded-full bg-[#b8ff2c] px-4 text-sm font-bold text-[#090c12] disabled:opacity-60"
        >
          {busy ? "Checking in…" : "Hear my weekly AI check-in"}
        </button>
        {reviewText ? (
          <p className="mt-3 text-sm leading-6 text-[#f4f7fb]">{reviewText}</p>
        ) : (
          <p className="mt-3 text-sm text-[#93a0b5]">
            Your coach will recap real sets, PRs, streak, and form in the language you pick.
          </p>
        )}
        {reviewModel ? (
          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-[#93a0b5]">
            {reviewModel}
          </p>
        ) : null}
        <audio
          ref={audioRef}
          className="mt-3 w-full"
          controls
          src={audioUrl ?? undefined}
          preload="none"
        >
          Weekly check-in audio
        </audio>
      </article>

      <article className="rq-card rounded-[28px] p-4">
        <p className="text-xs uppercase tracking-[0.24em] text-[#f5c542]">
          Shareable PR & Streak Flex
        </p>
        <h2 className="mt-1 font-[family-name:var(--font-bebas)] text-3xl leading-none">
          1-tap PNG card
        </h2>
        <canvas
          ref={canvasRef}
          width={1080}
          height={1350}
          className="mt-3 h-auto w-full rounded-2xl border border-white/10 bg-[#090c12]"
          aria-label="RepQuest flex card preview"
        />
        <button
          type="button"
          onClick={downloadFlexCard}
          className="mt-3 min-h-[48px] w-full rounded-full bg-[#f5c542] px-4 text-sm font-bold text-[#090c12]"
        >
          Download Flex Card (PNG)
        </button>
        <button
          type="button"
          onClick={() => void shareFlexCard()}
          className="mt-2 min-h-[48px] w-full rounded-full border border-white/15 px-4 text-sm font-bold"
        >
          Share Flex Card
        </button>
      </article>

      <p className="px-1 text-sm text-[#93a0b5]" aria-live="polite">
        {status}
      </p>
      {error ? (
        <p className="rounded-2xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-100">
          {error}
        </p>
      ) : null}
    </section>
  );
}

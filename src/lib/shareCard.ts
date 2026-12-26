import type { AthleteSnapshot } from "@/lib/athlete-state";
import { buildExercisePrBoard, levelFromXp, rankTitle, sevenDayConsistencyVolume } from "@/lib/progress";
import type { ProgressLogSlice } from "@/lib/progress";

export const SHARE_CARD_WIDTH = 1080;
export const SHARE_CARD_HEIGHT = 1350;
export const SHARE_CARD_FOOTER = "repquest.apps.grok.bot · Powered by Sarvam AI";

export interface ShareCardModel {
  rankLabel: string;
  level: number;
  streak: number;
  totalXp: number;
  verifiedSetsTotal: number;
  activeDays7: number;
  weekVolumes: number[];
  highlightTitle: string;
  highlightDetail: string;
  topPrs: { exerciseName: string; stat: string }[];
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

/** Strip control characters and clamp length for canvas text. */
export function sanitizeShareText(input: string, maxLen = 120): string {
  const cleaned = input.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 1)}…`;
}

export function formatPrStat(bestReps: number, bestHoldSeconds: number): string {
  if (bestHoldSeconds > 0) return `${bestHoldSeconds}s hold`;
  return `${bestReps} rep PR`;
}

function logsToSlices(snapshot: AthleteSnapshot): ProgressLogSlice[] {
  const logs = snapshot.progressLogs ?? snapshot.recentLogs;
  return logs.map((log) => ({
    loggedAt: log.loggedAt,
    exerciseName: log.exerciseName,
    reps: log.reps,
    sets: log.sets,
    holdSeconds: log.holdSeconds,
    verified: log.verified,
    formScore: log.formScore,
  }));
}

export function buildShareCardFromSnapshot(
  snapshot: AthleteSnapshot,
  highlight?: { title: string; detail: string },
): ShareCardModel {
  const slices = logsToSlices(snapshot);
  const week = sevenDayConsistencyVolume(slices);
  const board = buildExercisePrBoard(slices);
  const xp = snapshot.profile.xp;
  const level = levelFromXp(xp);
  const verifiedSetsTotal = slices.filter((log) => log.verified).length;
  const topPr = board[0];
  const defaultHighlight = topPr
    ? {
        title: "Top personal record",
        detail: `${topPr.exerciseName} · ${formatPrStat(topPr.bestSetReps, topPr.bestHoldSeconds)}`,
      }
    : {
        title: "Calisthenics journey",
        detail: "Log a set to unlock your PR board",
      };

  return {
    rankLabel: rankTitle(level),
    level,
    streak: snapshot.profile.currentStreak,
    totalXp: xp,
    verifiedSetsTotal,
    activeDays7: week.filter((bar) => bar.active).length,
    weekVolumes: week.map((bar) => bar.repVolume),
    highlightTitle: sanitizeShareText(highlight?.title ?? defaultHighlight.title, 80),
    highlightDetail: sanitizeShareText(highlight?.detail ?? defaultHighlight.detail, 100),
    topPrs: board.slice(0, 3).map((row) => ({
      exerciseName: sanitizeShareText(row.exerciseName, 48),
      stat: sanitizeShareText(formatPrStat(row.bestSetReps, row.bestHoldSeconds), 32),
    })),
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Renders a 1080×1350 story card onto the given canvas. */
export function renderWorkoutShareCard(
  canvas: HTMLCanvasElement,
  model: ShareCardModel,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2d context unavailable");

  canvas.width = SHARE_CARD_WIDTH;
  canvas.height = SHARE_CARD_HEIGHT;

  const gradient = ctx.createLinearGradient(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
  gradient.addColorStop(0, "#090b10");
  gradient.addColorStop(0.5, "#0d121c");
  gradient.addColorStop(1, "#0A0C10");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  ctx.strokeStyle = "rgba(200, 241, 53, 0.15)";
  ctx.lineWidth = 2;
  roundRect(ctx, 48, 48, SHARE_CARD_WIDTH - 96, SHARE_CARD_HEIGHT - 96, 32);
  ctx.stroke();

  ctx.fillStyle = "#C8F135";
  ctx.font = "bold 56px system-ui, sans-serif";
  ctx.fillText("REPQUEST", 96, 140);

  ctx.fillStyle = "#f4f7fb";
  ctx.font = "600 40px system-ui, sans-serif";
  ctx.fillText(`${model.rankLabel} · Lv ${model.level}`, 96, 210);

  ctx.fillStyle = "#94A0B4";
  ctx.font = "32px system-ui, sans-serif";
  ctx.fillText(`${model.streak} day streak`, 96, 280);
  ctx.fillText(`${model.totalXp.toLocaleString()} XP total`, 96, 330);
  ctx.fillText(`${model.verifiedSetsTotal} video-verified sets`, 96, 380);
  ctx.fillText(`${model.activeDays7}/7 active days`, 96, 430);

  const barY = 470;
  const barMaxH = 120;
  const barW = 48;
  const gap = 24;
  const maxVol = Math.max(1, ...model.weekVolumes);
  model.weekVolumes.forEach((volume, index) => {
    const x = 96 + index * (barW + gap);
    const h = volume === 0 ? 8 : 16 + (volume / maxVol) * (barMaxH - 16);
    ctx.fillStyle = volume > 0 ? "#C8F135" : "rgba(255,255,255,0.12)";
    roundRect(ctx, x, barY + barMaxH - h, barW, h, 8);
    ctx.fill();
  });

  ctx.fillStyle = "#C8F135";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText("HIGHLIGHT", 96, 670);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 44px system-ui, sans-serif";
  wrapText(ctx, model.highlightTitle, 96, 730, SHARE_CARD_WIDTH - 192, 52);

  ctx.fillStyle = "#c5d0e0";
  ctx.font = "32px system-ui, sans-serif";
  wrapText(ctx, model.highlightDetail, 96, 810, SHARE_CARD_WIDTH - 192, 42);

  ctx.fillStyle = "#C8F135";
  ctx.font = "600 28px system-ui, sans-serif";
  ctx.fillText("TOP PRs", 96, 950);

  model.topPrs.forEach((pr, index) => {
    const y = 1010 + index * 72;
    ctx.fillStyle = "#f4f7fb";
    ctx.font = "600 34px system-ui, sans-serif";
    ctx.fillText(pr.exerciseName, 96, y);
    ctx.fillStyle = "#34d399";
    ctx.font = "600 30px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(pr.stat, SHARE_CARD_WIDTH - 96, y);
    ctx.textAlign = "left";
  });

  ctx.fillStyle = "rgba(147, 160, 181, 0.9)";
  ctx.font = "26px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(SHARE_CARD_FOOTER, SHARE_CARD_WIDTH / 2, SHARE_CARD_HEIGHT - 72);
  ctx.textAlign = "left";
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  const words = text.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
}

export async function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not export PNG"));
    }, "image/png");
  });
}

export async function shareOrDownloadPng(blob: Blob, filename = "repquest-pr-card.png"): Promise<void> {
  const file = new File([blob], filename, { type: "image/png" });
  const canShare =
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({ files: [file] });

  if (canShare) {
    await navigator.share({
      files: [file],
      title: "RepQuest progress",
      text: "My calisthenics progress on RepQuest",
    });
    return;
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
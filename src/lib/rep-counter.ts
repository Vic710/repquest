export type RepPhase = "TOP" | "ECCENTRIC" | "BOTTOM" | "CONCENTRIC";

export interface RepCounterConfig {
  upAngle: number;
  downAngle: number;
  minDwellMs: number;
}

export interface RepSnapshot {
  phase: RepPhase;
  reps: number;
  angle: number | null;
  formScore: number | null;
}

const DEFAULTS: Record<string, RepCounterConfig> = {
  squat: { upAngle: 160, downAngle: 100, minDwellMs: 250 },
  pushup: { upAngle: 155, downAngle: 95, minDwellMs: 220 },
  pullup: { upAngle: 150, downAngle: 80, minDwellMs: 220 },
  dip: { upAngle: 155, downAngle: 95, minDwellMs: 220 },
  hold: { upAngle: 170, downAngle: 150, minDwellMs: 400 },
};

export function configForExercise(name: string): RepCounterConfig {
  const lower = name.toLowerCase();
  if (lower.includes("pull")) return DEFAULTS.pullup;
  if (lower.includes("dip")) return DEFAULTS.dip;
  if (lower.includes("plank") || lower.includes("hold")) return DEFAULTS.hold;
  if (lower.includes("push")) return DEFAULTS.pushup;
  if (lower.includes("squat") || lower.includes("pistol")) return DEFAULTS.squat;
  return DEFAULTS.hold;
}

export class HysteresisRepCounter {
  private phase: RepPhase = "TOP";
  private reps = 0;
  private downAt: number | null = null;
  private ema: number | null = null;
  private scores: number[] = [];

  constructor(private readonly config: RepCounterConfig) {}

  reset() {
    this.phase = "TOP";
    this.reps = 0;
    this.downAt = null;
    this.ema = null;
    this.scores = [];
  }

  snapshot(): RepSnapshot {
    const formScore =
      this.reps === 0
        ? null
        : this.scores.length === 0
          ? 100
          : Math.round(this.scores.reduce((sum, value) => sum + value, 0) / this.scores.length);
    return { phase: this.phase, reps: this.reps, angle: this.ema, formScore };
  }

  step(angle: number, now: number, formScore = 100): RepSnapshot {
    this.ema = this.ema === null ? angle : 0.5 * angle + 0.5 * this.ema;
    this.scores.push(Math.max(0, Math.min(100, formScore)));
    const value = angle;

    if (this.phase === "TOP" && value <= this.config.downAngle) {
      this.phase = "ECCENTRIC";
      this.downAt = now;
    } else if (this.phase === "ECCENTRIC" && value <= this.config.downAngle) {
      this.phase = "BOTTOM";
    } else if (
      (this.phase === "BOTTOM" || this.phase === "ECCENTRIC") &&
      value >= this.config.upAngle
    ) {
      const dwell = now - (this.downAt ?? now);
      if (dwell >= this.config.minDwellMs) {
        this.reps += 1;
      }
      this.downAt = null;
      this.phase = "TOP";
    } else if (this.phase === "CONCENTRIC" && value >= this.config.upAngle) {
      this.phase = "TOP";
    }

    return this.snapshot();
  }
}

export function bodyLineScore(shoulderY: number, hipY: number, ankleY: number): number {
  const expected = (shoulderY + ankleY) / 2;
  const sag = Math.abs(hipY - expected);
  return Math.max(0, Math.round(100 - sag * 400));
}

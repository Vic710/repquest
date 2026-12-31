import { chatComplete, isSarvamConfigured } from "@/lib/sarvam";
import { extractJsonObject } from "@/lib/parse";
import {
  RELEASE_GOAL_LABELS,
  athleteLevelFromAnswers,
  type ReleaseOnboardingAnswers,
} from "@/lib/releaseOnboarding";

export interface GeneratedPlanDay {
  day: string;
  title: string;
  focus: string;
  minutes: number;
  blocks: string[];
}

export interface GeneratedPlan {
  title: string;
  summary: string;
  level: "beginner" | "intermediate" | "advanced";
  weeks: number;
  days: GeneratedPlanDay[];
  firstSession: string[];
  why: string[];
}

const DAY_LABELS: Record<string, string> = {
  mon: "Monday",
  tue: "Tuesday",
  wed: "Wednesday",
  thu: "Thursday",
  fri: "Friday",
  sat: "Saturday",
  sun: "Sunday",
};

function equipmentLine(answers: ReleaseOnboardingAnswers): string {
  if (answers.equipment.includes("none") && answers.equipment.length === 1) {
    return "bodyweight only";
  }
  return answers.equipment.filter((item) => item !== "none").join(", ") || "bodyweight only";
}

export function fallbackGeneratedPlan(answers: ReleaseOnboardingAnswers): GeneratedPlan {
  const level = athleteLevelFromAnswers(answers);
  const goal = RELEASE_GOAL_LABELS[answers.goal];
  const days = answers.trainingDays.slice(0, answers.daysPerWeek).map((day, index) => {
    const pullFocus = answers.goal === "first_pullup" || answers.goal === "muscle_up";
    const title =
      index % 2 === 0
        ? pullFocus
          ? "Pull strength"
          : "Push and skill"
        : "Legs, trunk, and easy skill";
    const blocks =
      index % 2 === 0
        ? [
            pullFocus ? "Scapular pull-ups or bar hang" : "Push-up progression",
            "Rows or inverted rows if a bar is available",
            "Hollow hold",
          ]
        : ["Squat pattern", "Plank or dead bug", "Skill practice for the goal"];
    return {
      day: DAY_LABELS[day] ?? day,
      title,
      focus: goal,
      minutes: answers.sessionMinutes,
      blocks,
    };
  });

  return {
    title: `${goal} plan`,
    summary: `${answers.daysPerWeek} days a week, ${answers.sessionMinutes} minutes, ${level} start, ${equipmentLine(answers)}.`,
    level,
    weeks: 8,
    days,
    firstSession: days[0]?.blocks ?? ["Easy full-body session"],
    why: [
      `Goal: ${goal}.`,
      `Self-test: ${answers.maxPushups} push-ups, ${answers.maxPullups} pull-ups, ${answers.deadHangSec}s hang.`,
      answers.injuries.includes("none")
        ? "No injury limit recorded."
        : `Limits noted: ${answers.injuries.join(", ")}.`,
    ],
  };
}

function normalizePlan(raw: Record<string, unknown>, answers: ReleaseOnboardingAnswers): GeneratedPlan | null {
  const fallback = fallbackGeneratedPlan(answers);
  const title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim().slice(0, 80) : fallback.title;
  const summary =
    typeof raw.summary === "string" && raw.summary.trim() ? raw.summary.trim().slice(0, 240) : fallback.summary;
  const daysRaw = Array.isArray(raw.days) ? raw.days : [];
  const days: GeneratedPlanDay[] = [];
  for (const entry of daysRaw.slice(0, 6)) {
    if (!entry || typeof entry !== "object") continue;
    const day = entry as Record<string, unknown>;
    const blocks = Array.isArray(day.blocks)
      ? day.blocks.filter((item): item is string => typeof item === "string").slice(0, 6)
      : [];
    if (blocks.length === 0) continue;
    days.push({
      day: typeof day.day === "string" ? day.day.slice(0, 16) : "Day",
      title: typeof day.title === "string" ? day.title.slice(0, 60) : "Session",
      focus: typeof day.focus === "string" ? day.focus.slice(0, 60) : fallback.title,
      minutes: answers.sessionMinutes,
      blocks,
    });
  }
  if (days.length === 0) return null;
  const why = Array.isArray(raw.why)
    ? raw.why.filter((item): item is string => typeof item === "string").slice(0, 4)
    : fallback.why;
  return {
    title,
    summary,
    level: fallback.level,
    weeks: 8,
    days,
    firstSession: days[0]?.blocks ?? fallback.firstSession,
    why: why.length > 0 ? why : fallback.why,
  };
}

export async function generateReleasePlan(
  answers: ReleaseOnboardingAnswers,
): Promise<{ plan: GeneratedPlan; source: "sarvam" | "fallback" }> {
  const fallback = fallbackGeneratedPlan(answers);
  if (!isSarvamConfigured()) {
    return { plan: fallback, source: "fallback" };
  }
  try {
    const content = await chatComplete({
      model: "sarvam-105b",
      temperature: 0.2,
      maxTokens: 900,
      messages: [
        {
          role: "system",
          content:
            "You write short calisthenics plans. Reply with JSON only: title, summary, days (array of day, title, focus, blocks string array), why (string array). No medical claims. Respect injuries and equipment.",
        },
        {
          role: "user",
          content: JSON.stringify(answers),
        },
      ],
    });
    const parsed = extractJsonObject(content);
    const plan = parsed ? normalizePlan(parsed, answers) : null;
    if (!plan) return { plan: fallback, source: "fallback" };
    return { plan, source: "sarvam" };
  } catch {
    return { plan: fallback, source: "fallback" };
  }
}

export function teaserPlan(plan: GeneratedPlan): GeneratedPlan {
  return {
    ...plan,
    days: plan.days.map((day, index) =>
      index === 0
        ? day
        : {
            ...day,
            blocks: ["Locked until you start the plan"],
          },
    ),
  };
}

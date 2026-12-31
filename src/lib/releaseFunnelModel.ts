import { gradeForSkill } from "@/lib/skillGrades";
import {
  RELEASE_GOAL_LABELS,
  projectedProgress,
  type ReleaseOnboardingAnswers,
  type ReleaseWeekday,
} from "@/lib/releaseOnboarding";

const DAY_SHORT: Record<ReleaseWeekday, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

const EQUIPMENT_COPY: Record<string, string> = {
  none: "bodyweight",
  pullup_bar: "pull-up bar",
  dip_bars: "dip bars",
  parallettes: "parallettes",
  rings: "rings",
  gym: "gym",
};

export function trainingDayLabels(answers: ReleaseOnboardingAnswers): string[] {
  return answers.trainingDays.slice(0, answers.daysPerWeek).map((day) => DAY_SHORT[day]);
}

export function equipmentPhrase(answers: ReleaseOnboardingAnswers): string {
  const items = answers.equipment.filter((item) => item !== "none").map((item) => EQUIPMENT_COPY[item] ?? item);
  return items.length > 0 ? items.join(", ") : "bodyweight";
}

export function buildChecklist(answers: ReleaseOnboardingAnswers, languageLabel: string): string[] {
  const days = trainingDayLabels(answers).join("/");
  const sport = answers.otherSports.find((item) => item !== "none");
  const sportLine = sport
    ? `Leaving room around your ${sport.replace("_", " ")} days`
    : `Placing sessions on ${days || "your training days"}`;
  return [
    `Calibrating to ${answers.maxPushups} push-ups, ${answers.maxPullups} pull-ups`,
    `Using your ${answers.deadHangSec}s hang and ${answers.plankSec}s plank`,
    sportLine,
    `Picking ${equipmentPhrase(answers)} progressions`,
    answers.injuries.includes("none")
      ? "Keeping the first week joint-friendly"
      : `Working around ${answers.injuries.filter((item) => item !== "none").join(", ").replaceAll("_", " ")}`,
    `Setting ${languageLabel} coaching and a ${answers.sessionMinutes}-minute session`,
  ];
}

export function hangInterstitial(answers: ReleaseOnboardingAnswers): { title: string; body: string } {
  if (answers.goal === "first_pullup" || answers.goal === "muscle_up") {
    return {
      title: `A ${answers.deadHangSec}s hang is a starting measure, not a deadline.`,
      body: "The plan uses that hang, plus your pull-up count, to choose the first progressions. Week numbers later in the funnel are checkpoints, not promises.",
    };
  }
  return {
    title: "Your self-tests set the first dose.",
    body: "Push-ups, hangs, plank, and handstand time tell the plan where to start. Nothing here is a ranking against other athletes.",
  };
}

export function milestoneForGoal(answers: ReleaseOnboardingAnswers): {
  label: string;
  week: number;
  note: string;
} {
  const goal = RELEASE_GOAL_LABELS[answers.goal];
  let week = 6;
  if (answers.goal === "first_pullup") {
    week = answers.maxPullups >= 1 ? 3 : answers.deadHangSec >= 20 ? 5 : 6;
  } else if (answers.goal === "muscle_up") {
    week = answers.maxPullups >= 8 ? 6 : 8;
  } else if (answers.goal === "handstand") {
    week = answers.wallHandstandSec >= 20 ? 4 : 7;
  } else if (answers.goal === "planche") {
    week = 8;
  } else {
    week = 4;
  }
  return {
    label: `${goal} checkpoint around week ${week}`,
    week,
    note: "This week is a plan checkpoint from your answers. It is not a guaranteed date.",
  };
}

export function skillPathForGoal(answers: ReleaseOnboardingAnswers): {
  id: string;
  name: string;
  grade: string;
}[] {
  const metrics = { heightCm: answers.heightCm, weightKg: answers.weightKg };
  const paths: Record<ReleaseOnboardingAnswers["goal"], { id: string; name: string }[]> = {
    first_pullup: [
      { id: "web-dead-hang", name: "Dead hang" },
      { id: "negative-pullup", name: "Negative pull-up" },
      { id: "pullup", name: "Pull-up" },
    ],
    muscle_up: [
      { id: "pullup", name: "Pull-up" },
      { id: "dip", name: "Dip" },
      { id: "muscle-up", name: "Muscle-up" },
    ],
    handstand: [
      { id: "wall-handstand", name: "Wall handstand" },
      { id: "freestanding-handstand", name: "Freestanding handstand" },
    ],
    planche: [
      { id: "pseudo-planche-pushup", name: "Pseudo planche push-up" },
      { id: "tuck-planche", name: "Tuck planche" },
      { id: "full-planche", name: "Full planche" },
    ],
    general_strength: [
      { id: "pushup", name: "Push-up" },
      { id: "pullup", name: "Pull-up" },
      { id: "plank", name: "Plank" },
    ],
    fat_loss: [
      { id: "air-squat", name: "Air squat" },
      { id: "pushup", name: "Push-up" },
      { id: "plank", name: "Plank" },
    ],
  };
  return paths[answers.goal].map((node) => ({
    ...node,
    grade: gradeForSkill(node.id, metrics).effectiveGrade,
  }));
}

export function teaserWeeks(answers: ReleaseOnboardingAnswers): {
  week: number;
  locked: boolean;
  days: string[];
}[] {
  const days = trainingDayLabels(answers);
  return Array.from({ length: 4 }, (_, index) => ({
    week: index + 1,
    locked: index > 0,
    days,
  }));
}

export { projectedProgress };

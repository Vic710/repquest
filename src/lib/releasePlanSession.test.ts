import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { GeneratedPlan } from "@/lib/planGeneration";
import {
  releaseSessionCompleted,
  releaseWorkout,
  selectReleaseSession,
} from "@/lib/releasePlanSession";
import { ReleasePlanCard, ReleaseTodayCard } from "@/components/release/ReleasePlanCard";
import { AppEntry } from "@/components/release/AppEntry";

const plan: GeneratedPlan = {
  title: "First pull-up plan",
  summary: "3 days a week, 30 minutes.",
  level: "beginner",
  weeks: 8,
  days: [
    { day: "Monday", title: "Pull strength", focus: "pull", minutes: 30, blocks: ["Scapular pull-ups or bar hang", "Rows", "Hollow hold"] },
    { day: "Wednesday", title: "Legs and core", focus: "legs", minutes: 30, blocks: ["Squats", "Plank"] },
    { day: "Friday", title: "Skill practice", focus: "pull", minutes: 30, blocks: ["Push-ups 3 x 8", "Dead hang 30 seconds"] },
  ],
  firstSession: [],
  why: [],
};

describe("release plan sessions", () => {
  it("selects the session scheduled for today in India", () => {
    const selected = selectReleaseSession(plan, new Date("2026-12-30T06:00:00Z"));
    expect(selected?.day.title).toBe("Legs and core");
    expect(selected?.isToday).toBe(true);
  });

  it("uses the Indian calendar day near midnight", () => {
    const selected = selectReleaseSession(plan, new Date("2026-12-29T19:00:00Z"));
    expect(selected?.day.day).toBe("Wednesday");
  });

  it("shows the next scheduled session on a rest day, wrapping to the following week", () => {
    const thursday = selectReleaseSession(plan, new Date("2026-12-31T06:00:00Z"));
    expect(thursday?.day.day).toBe("Friday");
    expect(thursday?.isToday).toBe(false);
    const sunday = selectReleaseSession(plan, new Date("2027-01-03T06:00:00Z"));
    expect(sunday?.day.day).toBe("Monday");
    expect(sunday?.isToday).toBe(false);
  });

  it("handles empty plans and plans without weekday names", () => {
    expect(selectReleaseSession({ ...plan, days: [] }, new Date())).toBeNull();
    const custom = { ...plan, days: plan.days.map((day, i) => ({ ...day, day: "Day " + (i + 1) })) };
    expect(selectReleaseSession(custom, new Date())?.isToday).toBe(true);
  });

  it("turns the quiz plan into a playable workout", () => {
    const monday = releaseWorkout(plan, plan.days[0], "en-IN");
    expect(monday.title).toBe("Monday · Pull strength");
    expect(monday.exercises.map((e) => e.name)).toEqual(plan.days[0].blocks);
    expect(monday.exercises[1]).toMatchObject({ targetSets: 2, targetReps: 6, targetHoldSeconds: null });
    expect(monday.exercises[2]).toMatchObject({ targetSets: 2, targetHoldSeconds: 20 });

    const friday = releaseWorkout(plan, plan.days[2], "hi-IN");
    expect(friday.languageCode).toBe("hi-IN");
    expect(friday.exercises[0]).toMatchObject({ targetSets: 3, targetReps: 8, targetHoldSeconds: null });
    expect(friday.exercises[1]).toMatchObject({ targetHoldSeconds: 30 });
  });

  it("marks a session complete only after every prescribed set is logged", () => {
    const session = releaseWorkout(plan, plan.days[1], "en-IN");
    expect(releaseSessionCompleted(session, [{ exerciseName: "Squats", sets: 2 }])).toBe(false);
    expect(releaseSessionCompleted(session, [
      { exerciseName: "Squats", sets: 2 },
      { exerciseName: "Plank", sets: 2 },
    ])).toBe(true);
  });

  it("renders no release session outside the paid release experience", () => {
    expect(renderToStaticMarkup(createElement(ReleaseTodayCard, { languageCode: "en-IN" }))).toBe("");
    expect(renderToStaticMarkup(createElement(ReleasePlanCard))).toBe("");
    expect(renderToStaticMarkup(createElement(AppEntry))).not.toContain("Today's session");
  });
});

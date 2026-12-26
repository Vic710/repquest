import { describe, expect, it } from "vitest";
import { getNode } from "@/data/calisthenics-kb";
import {
  adaptiveQuestFromNode,
  generateHabitIcs,
  getComebackPrompt,
  isValidHabitTime,
  logMatchesQuestNode,
  pickRescueMicroAction,
} from "@/lib/reminders";

describe("habit calendar ICS", () => {
  it("builds a repeating daily RFC-5545 event", () => {
    const ics = generateHabitIcs({
      timeHHMM: "07:30",
      goalTitle: "first pull-up",
      durationMin: 25,
      now: new Date("2026-12-26T06:00:00"),
    });

    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("RRULE:FREQ=DAILY");
    expect(ics).toContain("SUMMARY:RepQuest Calisthenics Session");
    expect(ics).toContain("DURATION:PT25M");
    expect(ics).toContain("DTSTART:20261226T073000");
    expect(ics).toContain("first pull-up");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("rolls the first occurrence to tomorrow when today's time has passed", () => {
    const ics = generateHabitIcs({
      timeHHMM: "07:30",
      goalTitle: "handstand",
      durationMin: 20,
      now: new Date("2026-12-26T08:00:00"),
    });
    expect(ics).toContain("DTSTART:20261227T073000");
  });

  it("falls back to a safe time and duration for invalid input", () => {
    expect(isValidHabitTime("18:00")).toBe(true);
    expect(isValidHabitTime("25:00")).toBe(false);
    const ics = generateHabitIcs({
      timeHHMM: "99:99",
      goalTitle: "  ",
      durationMin: 0,
      now: new Date("2026-12-26T10:00:00"),
    });
    expect(ics).toContain("DTSTART:20261226T180000");
    expect(ics).toContain("DURATION:PT30M");
    expect(ics).toContain("calisthenics");
  });
});

describe("streak comeback prompts", () => {
  it("rotates rescue copy instead of always mentioning push-ups", () => {
    const morning = getComebackPrompt({
      streak: 4,
      setsToday: 0,
      freezeCount: 0,
      now: new Date("2026-12-26T08:00:00"),
    });
    const evening = getComebackPrompt({
      streak: 4,
      setsToday: 0,
      freezeCount: 0,
      now: new Date("2026-12-26T20:00:00"),
    });
    expect(morning.kind).toBe("rescue");
    expect(morning.message).toMatch(/No-Zero-Day Rescue:/);
    expect(morning.rescueAction).not.toBeNull();
    expect(evening.rescueAction?.exerciseId).not.toBe(morning.rescueAction?.exerciseId);
  });

  it("uses quest node for rescue when provided", () => {
    const node = getNode("pull-scapular")!;
    const prompt = getComebackPrompt({
      streak: 2,
      setsToday: 0,
      freezeCount: 0,
      questNode: node,
    });
    expect(prompt.rescueAction?.exerciseId).toBe(node.id);
    expect(prompt.message).toContain(node.shortName ?? node.name);
  });

  it("mentions Freeze Shield when a freeze is available", () => {
    const prompt = getComebackPrompt({ streak: 3, setsToday: 0, freezeCount: 1 });
    expect(prompt.kind).toBe("freeze");
    expect(prompt.message).toContain("Freeze Shield");
  });

  it("starts a streak without guilt when the athlete is at zero", () => {
    const prompt = getComebackPrompt({ streak: 0, setsToday: 0, freezeCount: 0 });
    expect(prompt.kind).toBe("start");
    expect(prompt.message).toContain("No-Zero-Day Rescue");
  });

  it("celebrates a protected day after a set is logged", () => {
    const prompt = getComebackPrompt({ streak: 5, setsToday: 2, freezeCount: 0 });
    expect(prompt.kind).toBe("protected");
    expect(prompt.actionLabel).toBeNull();
  });
});

describe("adaptive quest helpers", () => {
  it("maps skill node to quick-log payload", () => {
    const node = getNode("core-hollow")!;
    const quest = adaptiveQuestFromNode(node);
    expect(quest.holdSeconds).toBeGreaterThan(0);
    expect(quest.exerciseId).toBe("core-hollow");
  });

  it("matches logs only for the quest exercise family", () => {
    const pullNode = getNode("pull-scapular")!;
    expect(
      logMatchesQuestNode({ exerciseId: "push-standard", exerciseName: "Push-Ups" }, pullNode),
    ).toBe(false);
    expect(
      logMatchesQuestNode(
        { exerciseId: "pull-scapular", exerciseName: "Scapular Pull-Ups" },
        pullNode,
      ),
    ).toBe(true);
  });

  it("picks different micro actions across time buckets", () => {
    const a = pickRescueMicroAction({ streak: 1, now: new Date("2026-12-26T09:00:00") });
    const b = pickRescueMicroAction({ streak: 1, now: new Date("2026-12-26T21:00:00") });
    expect(a.exerciseId).not.toBe(b.exerciseId);
  });
});
import { describe, expect, it } from "vitest";
import {
  generateHabitIcs,
  getComebackPrompt,
  isValidHabitTime,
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
  it("asks for a no-zero rescue when the streak is live and today is empty", () => {
    const prompt = getComebackPrompt({ streak: 4, setsToday: 0, freezeCount: 0 });
    expect(prompt.kind).toBe("rescue");
    expect(prompt.message).toContain("10 push-ups");
    expect(prompt.message).toContain("4-day streak");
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

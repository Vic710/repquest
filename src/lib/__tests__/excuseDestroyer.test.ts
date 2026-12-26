import { describe, expect, it } from "vitest";
import {
  EXCUSE_PRESET_CHIPS,
  activeSessionFromMicroQuest,
  buildExcuseDestroyerPrompt,
  microQuestTargetLine,
  microQuestTitle,
  fallbackExcuseResponse,
  inferExcusePattern,
  isValidExcuseResponse,
  normalizeExcuseResponse,
} from "@/lib/excuseDestroyer";

describe("excuseDestroyer", () => {
  it("defines five preset chips with patterns", () => {
    expect(EXCUSE_PRESET_CHIPS).toHaveLength(5);
    expect(EXCUSE_PRESET_CHIPS.map((chip) => chip.pattern)).toContain("later");
    expect(EXCUSE_PRESET_CHIPS.map((chip) => chip.label)).toContain("Kal se");
  });

  it("builds a Sarvam prompt without ellipsis placeholders", () => {
    const prompt = buildExcuseDestroyerPrompt("Kal se karunga", "hi-IN", "encouraging");
    expect(prompt).toContain("Kal se karunga");
    expect(prompt).not.toMatch(/\.\.\./);
    expect(prompt).toContain("pattern must be one of");
  });

  it("formats micro-quest title and target without duplicating the exercise name", () => {
    const quest = {
      exerciseId: "core-plank",
      exerciseName: "Plank",
      holdSeconds: 30,
      label: "30s hold, breathe slow",
    };
    expect(microQuestTitle(quest)).toBe("Plank");
    expect(microQuestTargetLine(quest)).toBe("30s hold · 2-min streak saver");
    expect(microQuestTargetLine(quest)).not.toContain("Plank");
  });

  it("rejects stub or empty excuse responses", () => {
    expect(
      isValidExcuseResponse({
        excuseHeard: "Kal se",
        pattern: "later",
        reframe: "Short",
        microQuest: { exerciseId: "x", exerciseName: "Push", targetReps: 5, label: "Do five" },
        spokenReply: "Go",
        languageCode: "hi-IN",
        source: "sarvam",
      }),
    ).toBe(false);
    expect(
      isValidExcuseResponse({
        excuseHeard: "Kal se",
        pattern: "later",
        reframe: "Tomorrow is heavier when today stays at zero — two minutes still count.",
        microQuest: {
          exerciseId: "push-standard",
          exerciseName: "Push-Ups",
          targetReps: 6,
          label: "Six push-ups, easy tempo, under two minutes.",
        },
        spokenReply: "Do minute abhi streak bachate hain — chalo.",
        languageCode: "hi-IN",
        source: "sarvam",
      }),
    ).toBe(true);
  });

  it("infers patterns and returns warm fallbacks", () => {
    expect(inferExcusePattern("Thak gaya yaar")).toBe("fatigue");
    const fb = fallbackExcuseResponse("Mood nahi hai", "hi-IN", "mood");
    expect(fb.source).toBe("fallback");
    expect(fb.microQuest.targetReps ?? fb.microQuest.holdSeconds).toBeGreaterThan(0);
    expect(fb.reframe.length).toBeGreaterThan(20);
  });

  it("normalizes valid model JSON", () => {
    const normalized = normalizeExcuseResponse(
      {
        excuseHeard: "Bas 5 min hai",
        pattern: "time",
        reframe: "Two minutes is enough to keep the streak alive before the day runs away.",
        spokenReply: "Quick squats now — log it and you are done.",
        languageCode: "hi-IN",
        microQuest: {
          exerciseId: "legs-squat",
          exerciseName: "Air Squats",
          targetReps: 8,
          label: "Eight squats, two sets, twenty second rest.",
        },
      },
      "Bas 5 min hai",
      "hi-IN",
    );
    expect(normalized?.pattern).toBe("time");
    expect(normalized?.microQuest.exerciseId).toBe("legs-squat");
  });

  it("builds a LiveWorkoutSession from micro-quest", () => {
    const session = activeSessionFromMicroQuest(
      {
        exerciseId: "core-plank",
        exerciseName: "Plank",
        holdSeconds: 25,
        label: "Hold steady",
      },
      "en-IN",
    );
    expect(session.title).toContain("2-Min");
    expect(session.exercises[0]?.targetHoldSeconds).toBe(25);
  });
});
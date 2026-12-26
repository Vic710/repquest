import { describe, expect, it } from "vitest";
import { personaInstruction } from "@/lib/coachPersona";

describe("coach persona prompt builder", () => {
  it("describes encouraging persona", () => {
    expect(personaInstruction("encouraging")).toMatch(/ENCOURAGING/i);
    expect(personaInstruction("encouraging")).toMatch(/supportive/i);
  });

  it("describes drill sergeant persona", () => {
    expect(personaInstruction("drill_sergeant")).toMatch(/DRILL SERGEANT/i);
    expect(personaInstruction("drill_sergeant")).toMatch(/zero excuses/i);
  });

  it("describes gym bro persona with Hinglish hype", () => {
    expect(personaInstruction("gym_bro")).toMatch(/GYM BRO/i);
    expect(personaInstruction("gym_bro")).toMatch(/Bhai solid set/i);
  });
});
import { describe, expect, it } from "vitest";
import { getIstDateKey, shiftIstDateKey } from "@/lib/dateKey";

describe("getIstDateKey", () => {
  it("uses Asia/Kolkata calendar day (not UTC slice)", () => {
    const utcLateNight = new Date("2026-12-26T20:00:00.000Z");
    expect(getIstDateKey(utcLateNight)).toBe("2026-12-27");
  });

  it("shifts IST date keys on the local calendar", () => {
    expect(shiftIstDateKey("2026-12-27", -1)).toBe("2026-12-26");
    expect(shiftIstDateKey("2026-12-31", 1)).toBe("2027-01-01");
  });
});
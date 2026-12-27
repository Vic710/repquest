import { describe, expect, it } from "vitest";
import { buildWeekConsistencyStrip, mondayOfWeekContaining } from "@/lib/weekConsistency";

describe("weekConsistency", () => {
  it("anchors a Mon–Sun strip on the week containing today", () => {
    const monday = mondayOfWeekContaining("2026-12-27");
    const { days, weekSets, weekXp } = buildWeekConsistencyStrip(
      [
        { date: "2026-12-26", sets: 2, xp: 40 },
        { date: "2026-12-27", sets: 3, xp: 60 },
      ],
      "2026-12-27",
    );
    expect(days).toHaveLength(7);
    expect(days[0]?.date).toBe(monday);
    expect(days[0]?.weekday).toBe("Mon");
    expect(days[6]?.weekday).toBe("Sun");
    expect(days.some((day) => day.date === "2026-12-26" && day.active)).toBe(true);
    expect(days.find((day) => day.isToday)?.date).toBe("2026-12-27");
    expect(weekSets).toBe(5);
    expect(weekXp).toBe(100);
  });
});
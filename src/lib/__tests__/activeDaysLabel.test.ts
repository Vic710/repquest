import { describe, expect, it } from "vitest";
import { formatActiveDaysLabel } from "@/lib/activeDaysLabel";

describe("formatActiveDaysLabel", () => {
  it("uses singular for one day", () => {
    expect(formatActiveDaysLabel(1)).toBe("1 active day");
  });

  it("uses plural for multiple days", () => {
    expect(formatActiveDaysLabel(3)).toBe("3 active days");
  });

  it("uses plural for zero", () => {
    expect(formatActiveDaysLabel(0)).toBe("0 active days");
  });
});
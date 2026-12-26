import { describe, expect, it } from "vitest";
import {
  averageFormScore,
  computeVerificationVerdict,
  validateVideoUploadFile,
  verifiedXpBonus,
  verifiedXpTotal,
} from "@/lib/videoVerify";

describe("videoVerify", () => {
  it("validates supported video types and size", () => {
    expect(
      validateVideoUploadFile({
        type: "video/mp4",
        size: 1024,
        name: "set.mp4",
      }).ok,
    ).toBe(true);
    expect(
      validateVideoUploadFile({
        type: "video/avi",
        size: 1024,
        name: "set.avi",
      }).ok,
    ).toBe(false);
    expect(
      validateVideoUploadFile({
        type: "video/webm",
        size: 51 * 1024 * 1024,
        name: "big.webm",
      }).ok,
    ).toBe(false);
  });

  it("scores verification verdict and XP bonus", () => {
    expect(computeVerificationVerdict({ reps: 8, avgFormScore: 91 }).isVerified).toBe(
      true,
    );
    expect(computeVerificationVerdict({ reps: 0, avgFormScore: 90 }).isVerified).toBe(
      false,
    );
    expect(computeVerificationVerdict({ reps: 5, avgFormScore: 59 }).isVerified).toBe(
      false,
    );
    expect(verifiedXpTotal(80)).toBe(120);
    expect(verifiedXpBonus(80)).toBe(40);
  });

  it("averages form samples", () => {
    expect(averageFormScore([80, 100])).toBe(90);
    expect(averageFormScore([])).toBe(0);
  });
});
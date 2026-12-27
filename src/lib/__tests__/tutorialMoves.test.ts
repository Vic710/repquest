import { describe, expect, it } from "vitest";
import {
  ALL_TUTORIAL_MOVES,
  CAMERA_PRESETS,
  FORM_GUIDE_BY_MOVE,
  ORBIT_CONTROL_LIMITS,
  cameraLookTarget,
  cameraPresetForMove,
  getVideoTutorialForMove,
  horizontalBodyOffsetZ,
  jointAngleHudLines,
  poseFor,
  youtubeEmbedSrc,
} from "@/lib/tutorialMoves";

const YT_ID = /^[\w-]{11}$/;

describe("tutorialMoves", () => {
  it("maps every tutorial move to a verified YouTube tutorial", () => {
    for (const move of ALL_TUTORIAL_MOVES) {
      const tutorial = getVideoTutorialForMove(move);
      expect(tutorial, `missing video for ${move}`).not.toBeNull();
      expect(tutorial!.videoId).toMatch(YT_ID);
      expect(tutorial!.creator.length).toBeGreaterThan(1);
      expect(tutorial!.url).toContain(tutorial!.videoId);
    }
  });

  it("defines form checkpoints for every move", () => {
    for (const move of ALL_TUTORIAL_MOVES) {
      const guide = FORM_GUIDE_BY_MOVE[move];
      expect(guide.phases.length).toBeGreaterThanOrEqual(2);
      expect(guide.voiceCueScript.length).toBeGreaterThan(10);
      expect(guide.mistakes.length).toBeGreaterThan(0);
    }
  });

  it("builds nocookie embed URLs with modest branding", () => {
    const url = youtubeEmbedSrc("IODxDxX7oi4");
    expect(url).toContain("youtube-nocookie.com/embed/IODxDxX7oi4");
    expect(url).toContain("rel=0");
    expect(url).toContain("modestbranding=1");
  });

  it("frames the 3D preview with mobile-safe camera presets", () => {
    for (const preset of Object.values(CAMERA_PRESETS)) {
      expect(preset.fov).toBe(42);
      const dist = Math.hypot(preset.position[0], preset.position[2]);
      expect(dist).toBeGreaterThanOrEqual(3.1);
      expect(dist).toBeLessThanOrEqual(4.2);
    }
    expect(ORBIT_CONTROL_LIMITS).toEqual({ minDistance: 1.8, maxDistance: 6.5 });
  });

  it("lowers camera target for floor drills", () => {
    expect(cameraLookTarget("push-up")[1]).toBeCloseTo(0.35, 2);
    expect(cameraLookTarget("squat")[1]).toBeCloseTo(0.85, 2);
    const floorSide = cameraPresetForMove("side", "plank");
    expect(floorSide.target[1]).toBeCloseTo(0.35, 2);
    expect(floorSide.position[1]).toBeLessThan(CAMERA_PRESETS.side.position[1]);
  });

  it("poses each move with props and plausible joint motion", () => {
    for (const move of ALL_TUTORIAL_MOVES) {
      const bottom = poseFor(move, 0.5);
      const top = poseFor(move, 0);
      expect(bottom.prop).toBe(top.prop);
      expect(Number.isFinite(bottom.rootY)).toBe(true);
    }
    expect(poseFor("pull-up", 0).prop).toBe("pullup-bar");
    expect(poseFor("push-up", 0).bodyRotX).toBeCloseTo(-Math.PI / 2, 1);
    expect(poseFor("push-up", 0).bodyOffsetZ).toBeLessThan(-0.5);
    expect(poseFor("plank", 0).bodyOffsetZ).toBeLessThan(-0.5);
    expect(horizontalBodyOffsetZ(0)).toBe(0);
    expect(poseFor("handstand", 0).bodyRotX).toBeCloseTo(Math.PI, 1);
    expect(poseFor("plank", 0.25).bodyRotX).toBeCloseTo(-Math.PI / 2, 1);
    const pullBottom = poseFor("pull-up", 0.5);
    const pullTop = poseFor("pull-up", 0);
    const elbowBottom = Math.abs(pullBottom.forearmL - pullBottom.upperArmL);
    const elbowTop = Math.abs(pullTop.forearmL - pullTop.upperArmL);
    expect(elbowBottom).toBeGreaterThan(elbowTop);
  });

  it("formats joint-angle HUD readouts for scrubbing", () => {
    const pose = poseFor("squat", 0.4);
    const lines = jointAngleHudLines("squat", pose);
    expect(lines.some((line) => line.includes("Hip"))).toBe(true);
    const pushLines = jointAngleHudLines("push-up", poseFor("push-up", 0.3));
    expect(pushLines.some((line) => line.includes("Elbow"))).toBe(true);
  });
});
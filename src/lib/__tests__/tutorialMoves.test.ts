import { describe, expect, it } from "vitest";
import {
  ALL_TUTORIAL_MOVES,
  CAMERA_PRESETS,
  FORM_GUIDE_BY_MOVE,
  ORBIT_CONTROL_LIMITS,
  cameraLookTarget,
  cameraPresetForMove,
  getVideoTutorialForMove,
  GLB_MODEL_BY_MOVE,
  has3DModelForMove,
  horizontalBodyOffsetZ,
  jointAngleHudLines,
  poseFor,
  youtubeEmbedSrc,
} from "@/lib/tutorialMoves";

const YT_ID = /^[\w-]{11}$/;

describe("tutorialMoves", () => {
  it("maps OpenGym GLBs and enables 3D for every tutorial move", () => {
    expect(GLB_MODEL_BY_MOVE["push-up"]).toBe("/models/opengym3d/push_up.glb");
    expect(GLB_MODEL_BY_MOVE.squat).toBe("/models/opengym3d/squat.glb");
    expect(GLB_MODEL_BY_MOVE.plank).toBe("/models/opengym3d/plank.glb");
    expect(GLB_MODEL_BY_MOVE.pistol).toBe("/models/opengym3d/pistol_squat.glb");
    for (const move of ALL_TUTORIAL_MOVES) {
      expect(has3DModelForMove(move)).toBe(true);
    }
  });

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
    expect(cameraLookTarget("push-up")).toEqual([0, 0.35, 0]);
    expect(cameraLookTarget("plank")).toEqual([0, 0.35, 0]);
    expect(cameraLookTarget("pike-push-up")).toEqual([0, 0.35, 0]);
    expect(cameraLookTarget("handstand")).toEqual([0, 0.35, 0]);
    expect(cameraLookTarget("pistol")).toEqual([0, 0.55, 0]);
    expect(cameraLookTarget("l-sit")[1]).toBeCloseTo(0.55, 2);
    expect(cameraLookTarget("pull-up")[1]).toBeCloseTo(1.05, 2);
    expect(cameraLookTarget("squat")[1]).toBeCloseTo(0.85, 2);
    for (const move of ["push-up", "plank", "pike-push-up"] as const) {
      const side = cameraPresetForMove("side", move);
      expect(side.target).toEqual([0, 0.35, 0]);
      expect(side.position[1]).toBeLessThan(CAMERA_PRESETS.side.position[1]);
    }
    for (const move of ["push-up", "plank"] as const) {
      const side = cameraPresetForMove("side", move);
      expect(Math.hypot(side.position[0], side.position[2])).toBeGreaterThan(3.8);
    }
    const squatSide = cameraPresetForMove("side", "squat");
    expect(Math.hypot(squatSide.position[0], squatSide.position[2])).toBeGreaterThan(3.9);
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
    expect(horizontalBodyOffsetZ(-Math.PI / 2)).toBeCloseTo(0.95, 2);
    expect(poseFor("push-up", 0).bodyOffsetZ).toBeCloseTo(0.95, 2);
    expect(poseFor("plank", 0).bodyOffsetZ).toBeCloseTo(0.95, 2);
    const pike = poseFor("pike-push-up", 0);
    expect(pike.bodyOffsetZ).toBeCloseTo(horizontalBodyOffsetZ(pike.bodyRotX), 2);
    expect(pike.bodyOffsetZ).toBeGreaterThan(0.5);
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
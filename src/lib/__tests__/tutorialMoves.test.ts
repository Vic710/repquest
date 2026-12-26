import { describe, expect, it } from "vitest";
import {
  ALL_TUTORIAL_MOVES,
  FORM_GUIDE_BY_MOVE,
  getVideoTutorialForMove,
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
});
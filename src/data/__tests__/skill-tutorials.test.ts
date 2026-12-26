import { describe, expect, it } from "vitest";
import {
  SKILL_TUTORIALS,
  SKILL_TUTORIAL_COUNT,
  getTutorialForSkill,
} from "@/data/skill-tutorials";
import { SKILL_WEB_NODES } from "@/lib/skillWeb";

const YT_ID = /^[\w-]{11}$/;

describe("skill-tutorials", () => {
  it("defines exactly 38 oEmbed-verified tutorials", () => {
    expect(SKILL_TUTORIAL_COUNT).toBe(38);
    expect(Object.keys(SKILL_TUTORIALS)).toHaveLength(38);
  });

  it("uses valid YouTube videoId and watch URLs for every entry", () => {
    for (const [key, tutorial] of Object.entries(SKILL_TUTORIALS)) {
      expect(tutorial.videoId, key).toMatch(YT_ID);
      expect(tutorial.url).toBe(`https://www.youtube.com/watch?v=${tutorial.videoId}`);
      expect(tutorial.title.length).toBeGreaterThan(4);
      expect(tutorial.creator.length).toBeGreaterThan(1);
      expect(tutorial.cuesHint.length).toBeGreaterThan(20);
    }
  });

  it("maps every skill web node to a tutorial by node id", () => {
    for (const node of SKILL_WEB_NODES) {
      const tutorial = SKILL_TUTORIALS[node.id];
      expect(tutorial, `missing tutorial for web node ${node.id}`).toBeDefined();
      expect(tutorial.videoId).toMatch(YT_ID);
    }
  });

  it("resolves common aliases and exercise library lookups", () => {
    expect(getTutorialForSkill("pull-up")?.videoId).toBe(SKILL_TUTORIALS.pullup.videoId);
    expect(getTutorialForSkill("push-standard")?.videoId).toBe(SKILL_TUTORIALS.pushup.videoId);
    expect(getTutorialForSkill("weighted-pullup")?.videoId).toBe(
      SKILL_TUTORIALS["web-chest-to-bar"].videoId,
    );
    expect(getTutorialForSkill("Pull-Up")?.videoId).toBe(SKILL_TUTORIALS.pullup.videoId);
  });
});
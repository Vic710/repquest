import { getSkill } from "@/data/skill-tree";
import { fuzzyRagRank } from "@/lib/fuzzySearch";
import { SKILL_WEB_NODES } from "@/lib/skillWeb";

export interface SkillTutorial {
  videoId: string;
  title: string;
  creator: string;
  cuesHint: string;
  url: string;
}

function yt(
  videoId: string,
  title: string,
  creator: string,
  cuesHint: string,
): SkillTutorial {
  return {
    videoId,
    title,
    creator,
    cuesHint,
    url: `https://www.youtube.com/watch?v=${videoId}`,
  };
}

export const SKILL_TUTORIALS: Record<string, SkillTutorial> = {
  foundation: yt(
    "90zaCFYwEpM",
    "How to Start Calisthenics (Beginner Workout)",
    "FitnessFAQs",
    "Start with the basics: a simple full-body beginner routine of pushes, pulls, squats and core, done with clean form before chasing skills.",
  ),
  "web-dead-hang": yt(
    "fq9gDvNZQ2c",
    "How To Dead Hang Correctly?",
    "FitnessFAQs",
    "Grip the bar just outside shoulder width, keep ribs down, and hang with control; build time gradually without swinging.",
  ),
  "web-scap-pull": yt(
    "-ZIpSoTRsuE",
    "Scapular Pull Ups (Beginner to Advanced Progressions)",
    "Zack Henderson",
    "Start from a dead hang with ribs down. Depress and retract the shoulder blades without bending the elbows. Pause one second at the top, then lower under control.",
  ),
  "negative-pullup": yt(
    "t3bmQdWTbA4",
    "How To Do Negative Pull Ups | Correct Form",
    "Calixpert",
    "Jump or step to chin-over-bar with a hollow body. Lower for 3-5 seconds, keeping shoulders packed. Reset fully at the bottom before the next rep.",
  ),
  pullup: yt(
    "eGo4IYlbE5g",
    "The Perfect Pull Up - Do it right!",
    "Calisthenicmovement",
    "Dead hang, packed shoulders, then pull elbows to the ribs. Chin clears the bar without craning the neck. Full hang at the bottom of every rep. No kipping.",
  ),
  "web-chest-to-bar": yt(
    "LKLV8-P-WrM",
    "The Ultimate Guide to Chest-to-Bar Pull Ups with Antranik",
    "Antranik Kizirian",
    "Pull explosively from a packed hang and lean the torso back slightly so the chest, not just the chin, reaches the bar. Control the descent.",
  ),
  "web-archer-pull": yt(
    "LvekuNbCrFc",
    "How to archer pull ups? | Archer pull ups tutorial",
    "JustCalisthenics",
    "Pull toward one hand while the other arm stays long. Keep the working shoulder packed, not shrugged. Alternate sides or finish all reps on one side, then switch.",
  ),
  "web-one-arm-pull": yt(
    "mTJHClMQPM8",
    "How to One Arm Pull-Up Tutorial (BEST PROGRESSIONS)",
    "FitnessFAQs",
    "Start from a packed one-arm hang. Pull the elbow down, not out. Chin over bar without a kip.",
  ),
  "tuck-front-lever": yt(
    "lkGhntOoLNk",
    "How To Tuck Front Lever | Tutorial & Progressions",
    "Andrew Alinda",
    "Depress the scapulae and keep the arms straight. Pull the bar toward the hips without bending the elbows. Keep the tuck compact and the hips from dropping.",
  ),
  "full-front-lever": yt(
    "5g8-sj-8snc",
    "How To Front Lever Step By Step",
    "CHRIS HERIA",
    "Straight arms, depressed shoulders, posterior pelvic tilt. Squeeze glutes so the body stays one line. Look slightly forward, not at the feet.",
  ),
  "muscle-up": yt(
    "Fpk1a_PxEw4",
    "How to Muscle up: Muscleups Tutorial",
    "FitnessFAQs",
    "False grip or aggressive wrist turnover. Pull to the lower chest, then sit over the bar. Lock out the dip without a wild swing.",
  ),
  "incline-pushup": yt(
    "49jfZ_z7-us",
    "Incline Push Ups // Learn to Push Up for Beginners!",
    "Tom Morrison",
    "Hands under shoulders, body in one line. Lower chest to the bench, elbows ~45°. Lock out without sagging the hips.",
  ),
  pushup: yt(
    "IODxDxX7oi4",
    "The Perfect Push Up | Do it right!",
    "Calisthenicmovement",
    "Hollow body, glutes tight, neck neutral. Chest to a fist off the floor. Elbows track back, not flared to 90°.",
  ),
  "diamond-pushup": yt(
    "J0DnG1_S92I",
    "How To: Diamond Push-Up",
    "ScottHermanFitness",
    "Index fingers and thumbs form a diamond under the sternum. Elbows stay close to the ribs. Keep the same hollow line as a standard push-up.",
  ),
  "pseudo-planche-pushup": yt(
    "odcPqBOlJhI",
    "Planche Training: Pseudo Planche Done RIGHT!",
    "FitnessFAQs",
    "Lean shoulders past the wrists. Protract at the top. Keep a posterior pelvic tilt.",
  ),
  "tuck-planche": yt(
    "M5il8Jpltt8",
    "HOW TO TUCK PLANCHE",
    "CHRIS HERIA",
    "Lock the elbows, protract and elevate the shoulders, lean forward until the tucked knees float. Keep hips at shoulder height.",
  ),
  "full-planche": yt(
    "OmKfROtB45Q",
    "How To Full Planche | 10 Steps",
    "CHRIS HERIA",
    "Straight arms, protracted shoulders, strong forward lean; extend from tuck to advanced tuck, straddle, then full with the body parallel to the floor.",
  ),
  dip: yt(
    "2z8JmcrW-As",
    "The Perfect Dip - Do it right",
    "Calisthenicmovement",
    "Support lockout with shoulders packed. Lower until the shoulders pass the elbows. Keep the chest proud and the legs quiet.",
  ),
  "ring-dip": yt(
    "Kr5Uuuy5DAI",
    "How To Do Ring Dips (Correct Form)",
    "FitnessFAQs",
    "Rings vertical under the shoulders, turn the hands out slightly, lower until the shoulders pass the elbows, then press to a full lockout without swinging.",
  ),
  "web-pike-pushup": yt(
    "lIZ_C4VJnmc",
    "How to Master the Pike Pushup (Tutorial + Progressions)",
    "Chris Calisthenics",
    "Hips high in an inverted V, lower the crown of the head toward the floor in front of the hands, elbows tracking back, then press up.",
  ),
  "handstand-pushup": yt(
    "uZWjFe4fufA",
    "How to HANDSTAND PUSHUP | Beginner Tutorial",
    "FitnessFAQs",
    "From a wall handstand, lower under control until the head lightly touches the floor, then press to full lockout with ribs tucked.",
  ),
  plank: yt(
    "kL_NJAkCQBg",
    "Mastering the Plank - In Just 2 Minutes",
    "Calisthenicmovement",
    "Elbows under shoulders, posterior tilt. Squeeze glutes and quads. Breathe behind the brace.",
  ),
  "hollow-body": yt(
    "Qlfd9kbLuxw",
    "5 Ways to Master the Hollow Body Exercise",
    "FitnessFAQs",
    "Low back presses into the floor. Shoulders and legs hover. Arms can start by the ribs, then overhead.",
  ),
  "knee-raises": yt(
    "X-ACS9vpRyU",
    "How To: Hanging Knee / Leg Raise | BUILD A SCIENCED BASED 6-PACK!",
    "ScottHermanFitness",
    "Start from a packed hang. Curl the pelvis; knees to chest. Lower without swinging.",
  ),
  "leg-raises": yt(
    "Pr1ieGZ5atk",
    "Hanging Leg Raise | HOW-TO",
    "ATHLEAN-X",
    "Hang with packed shoulders, keep legs straight, posteriorly tilt the pelvis and raise legs toward the bar without swinging; lower slowly.",
  ),
  "web-dragon-flag": yt(
    "pvz7k5gO-DE",
    "Master the DRAGON FLAG | Learn in 5 Minutes",
    "FitnessFAQs",
    "Anchor the hands behind the head, lift into a straight body line on the upper back, and lower slowly without bending at the hips.",
  ),
  "web-tuck-lsit": yt(
    "K-c1xXiUWJE",
    "How To Do A Tuck LSit - LSit Progression Exercise",
    "More Than Lifting",
    "Depress the shoulders hard. Knees stay tight to the chest. Lock the elbows.",
  ),
  lsit: yt(
    "IUZJoSP66HI",
    "Floor L-sit Progression Tutorial by Antranik",
    "Antranik Kizirian",
    "Push the floor away and lift the hips. Point the toes, lock the knees. Keep shoulders depressed, chest proud.",
  ),
  vsit: yt(
    "XblDyJlfe3k",
    "L-Sit to V-Sit Tutorial - l sit Workout & Tutorial (ft. Fitnessfaqs)",
    "SaturnoMovement",
    "From a solid L-sit, compress and lift the straight legs above hip height while leaning the torso back slightly and keeping shoulders depressed.",
  ),
  "air-squat": yt(
    "z3XQ7T4-abQ",
    "You CAN do deep squats, my friend!",
    "Hybrid Calisthenics",
    "Sit between the hips, chest tall. Knees track over mid-foot. Stand by driving the floor away.",
  ),
  "bulgarian-split-squat": yt(
    "hiLF_pF3EJM",
    "Stop F*cking Up Bulgarian Split Squats (PROPER FORM!)",
    "ATHLEAN-X",
    "Rear foot on a bench, laces down. Most of the load stays on the front leg. Control the descent for two seconds.",
  ),
  "shrimp-squat": yt(
    "_FBuC-VPbRY",
    "Shrimp Squat Tutorial",
    "Al Kavadlo",
    "Hold the rear foot, knee traveling down. Keep the standing heel planted. Stand without bouncing off the rear knee.",
  ),
  "pistol-squat": yt(
    "ZiCxehLje9g",
    "You CAN do one leg squats, my friend!",
    "Hybrid Calisthenics",
    "Free leg reaches forward, heel down. Sit to full depth with a tall chest. Stand without the free heel tapping.",
  ),
  "web-dragon-squat": yt(
    "hm6WrUKWouo",
    "How to Dragon Squat in 6 Minutes",
    "Summerfunfitness",
    "From a pistol position, wrap the free leg behind the standing leg and sit down with control; keep the standing heel planted and use hip mobility progressions.",
  ),
  "wall-handstand": yt(
    "2-3wv5kLNnw",
    "The Complete Handstand Guide | From Absolute Beginner",
    "Tom Merrick",
    "Push tall through the shoulders. Squeeze glutes; ribs stay in. Look at the floor between the hands.",
  ),
  "freestanding-handstand": yt(
    "aXDxa79u0xQ",
    "How to Handstand - Absolute Beginners to Pro",
    "STRIQfit",
    "Kick up with a quiet bottom leg. Balance with fingers and a small shoulder shift. Bail with a cartwheel, never a collapse.",
  ),
  "web-elbow-lever": yt(
    "913o9RKJKd8",
    "Learn the Elbow Lever in 1 Day | Elbow Lever Tutorial",
    "Vitality",
    "Place bent elbows into the hips/lower abdomen, lean forward with straight body, and lift the legs until the body is parallel to the floor.",
  ),
  "web-human-flag": yt(
    "zKIrM55AAtk",
    "Human Flag for Beginners (4 BEST EXERCISES)",
    "FitnessFAQs",
    "Bottom arm pushes, top arm pulls on a vertical pole; lift the hips and extend the body sideways, progressing from tucked to straddle to full flag.",
  ),
};

const TUTORIAL_ALIASES: Record<string, string> = {
  "pull-up": "pullup",
  "pull-ups": "pullup",
  "pullup": "pullup",
  "weighted-pullup": "web-chest-to-bar",
  "chest-to-bar": "web-chest-to-bar",
  "push-up": "pushup",
  "push-ups": "pushup",
  "negative-pull-up": "negative-pullup",
  "negative-pull-ups": "negative-pullup",
  "l-sit": "lsit",
  "v-sit": "vsit",
  squat: "air-squat",
  "bodyweight-squat": "air-squat",
  "air-squat": "air-squat",
  "dead-hang": "web-dead-hang",
  "scapular-pull": "web-scap-pull",
  "scapular-pulls": "web-scap-pull",
  "archer-pull-up": "web-archer-pull",
  "one-arm-pull-up": "web-one-arm-pull",
  "dragon-flag": "web-dragon-flag",
  "tuck-l-sit": "web-tuck-lsit",
  "tuck-lsit": "web-tuck-lsit",
  "dragon-squat": "web-dragon-squat",
  "pike-push-up": "web-pike-pushup",
  "pike-pushup": "web-pike-pushup",
  dip: "dip",
  pistol: "pistol-squat",
  handstand: "wall-handstand",
  "elbow-lever": "web-elbow-lever",
  "human-flag": "web-human-flag",
  "ring-dip": "ring-dip",
};

const CURATED_TUTORIAL_ALIASES: Record<string, string> = {
  "pull-scapular": "web-scap-pull",
  "core-lsit": "web-tuck-lsit",
  "pull-negatives": "negative-pullup",
  "pull-ups": "pullup",
  "push-standard": "pushup",
  "push-incline": "incline-pushup",
  "push-diamond": "diamond-pushup",
  "push-pseudo-planche": "pseudo-planche-pushup",
  "push-dips": "dip",
  "legs-squat": "air-squat",
  "legs-bulgarian": "bulgarian-split-squat",
  "legs-pistol": "pistol-squat",
  "legs-shrimp": "shrimp-squat",
  "core-plank": "plank",
  "core-hollow": "hollow-body",
  "core-knee-raise": "knee-raises",
  "skills-muscle-up": "muscle-up",
  "skills-wall-hs": "wall-handstand",
  "skills-free-hs": "freestanding-handstand",
  "pull-tuck-lever": "tuck-front-lever",
  "pull-front-lever": "full-front-lever",
};

export function normalizeTutorialLookupKey(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/_/g, "-")
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");
}

function tutorialForKey(key: string): SkillTutorial | null {
  return SKILL_TUTORIALS[key] ?? null;
}

export function getTutorialForSkill(skillIdOrName: string): SkillTutorial | null {
  if (!skillIdOrName.trim()) return null;

  const raw = skillIdOrName.trim();
  const direct = tutorialForKey(raw);
  if (direct) return direct;

  const norm = normalizeTutorialLookupKey(raw);
  if (!norm) return null;

  const fromNorm = tutorialForKey(norm);
  if (fromNorm) return fromNorm;

  const aliasKey = TUTORIAL_ALIASES[norm] ?? CURATED_TUTORIAL_ALIASES[norm];
  if (aliasKey) {
    const fromAlias = tutorialForKey(aliasKey);
    if (fromAlias) return fromAlias;
  }

  const webNode = SKILL_WEB_NODES.find(
    (node) =>
      node.id === raw ||
      node.skillId === raw ||
      normalizeTutorialLookupKey(node.id) === norm ||
      (node.skillId ? normalizeTutorialLookupKey(node.skillId) === norm : false),
  );
  if (webNode) {
    const fromWeb = tutorialForKey(webNode.id);
    if (fromWeb) return fromWeb;
  }

  const skill = getSkill(raw);
  if (skill) {
    const fromSkill = tutorialForKey(skill.id);
    if (fromSkill) return fromSkill;
    const webBySkill = SKILL_WEB_NODES.find((node) => node.skillId === skill.id);
    if (webBySkill) {
      const fromWebSkill = tutorialForKey(webBySkill.id);
      if (fromWebSkill) return fromWebSkill;
    }
  }

  const webHit = fuzzyRagRank(SKILL_WEB_NODES, raw, {
    getFields: (node) => [
      { text: node.label, weight: 1.25 },
      { text: node.id.replace(/-/g, " "), weight: 0.65 },
      { text: (node.extraAliases ?? []).join(" "), weight: 1.05 },
    ],
    minScore: 38,
    limit: 1,
  })[0];
  if (webHit) {
    const fromLabel = tutorialForKey(webHit.item.id);
    if (fromLabel) return fromLabel;
  }

  const tutorialHit = fuzzyRagRank(Object.entries(SKILL_TUTORIALS), raw, {
    getFields: ([key, tutorial]) => [
      { text: tutorial.title, weight: 1.2 },
      { text: key.replace(/-/g, " "), weight: 0.85 },
    ],
    minScore: 36,
    limit: 1,
  })[0];
  if (tutorialHit) return tutorialHit.item[1];

  return null;
}

export const SKILL_TUTORIAL_COUNT = Object.keys(SKILL_TUTORIALS).length;

/** Resolve verified coach video for interactive tutorial moves (TutorialMove ids). */
export function getTutorialForTutorialMove(moveId: string): SkillTutorial | null {
  return getTutorialForSkill(moveId);
}
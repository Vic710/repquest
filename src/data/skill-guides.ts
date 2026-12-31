export interface SkillGuide {
  summary: string;
  setup: string;
  finish: string;
}

/** Original RepQuest coaching notes. Facts only; wording is ours. */
export const SKILL_GUIDES: Record<string, SkillGuide> = {
  foundation: {
    summary: "Build a weekly habit of easy pushing, pulling, squatting, and bracing.",
    setup: "Pick two or three moves you can already do with clean form.",
    finish: "Stop each set while the shape is still solid.",
  },
  "incline-pushup": {
    summary: "Hands on a bench or rail so the press stays honest while you learn the line.",
    setup: "Body straight from head to heel, hands under the shoulders.",
    finish: "Lower the chest to the edge, then press the surface away.",
  },
  pushup: {
    summary: "A full-body press. The plank line matters as much as the arm bend.",
    setup: "Hands under shoulders, ribs down, glutes on.",
    finish: "Chest close to the floor, elbows about 45 degrees, full lockout.",
  },
  "diamond-pushup": {
    summary: "Hands close together to load the triceps and inner chest.",
    setup: "Index fingers and thumbs form a diamond under the sternum.",
    finish: "Keep elbows tracking back, not flaring wide.",
  },
  "pseudo-planche-pushup": {
    summary: "Lean the shoulders past the wrists so the press starts to feel like a planche.",
    setup: "Fingers can point back or out; protract the shoulder blades.",
    finish: "Hold the lean through the whole rep. Do not dump into the wrists.",
  },
  "tuck-planche": {
    summary: "Feet leave the floor with knees tucked and hips at shoulder height.",
    setup: "Lean until the toes get light, then lift one knee at a time.",
    finish: "Hold a quiet tuck. If the hips drop, return to the lean.",
  },
  "full-planche": {
    summary: "A straight body held parallel to the floor on locked arms.",
    setup: "Earn the tuck and straddle first; keep the scapulae protracted.",
    finish: "Short holds with perfect line beat long holds with a sag.",
  },
  "web-dead-hang": {
    summary: "Hang from a bar and own the grip, ribs, and shoulder position.",
    setup: "Hands just outside shoulder width, feet off the floor.",
    finish: "Breathe. Stop before the grip fails open.",
  },
  "web-scap-pull": {
    summary: "Move only the shoulder blades: depress and retract without bending the elbows.",
    setup: "Start from a dead hang with long arms.",
    finish: "Pause at the top, then lower the blades under control.",
  },
  "negative-pullup": {
    summary: "Jump or step to the top, then lower for several seconds.",
    setup: "Chin over the bar, shoulders packed, hollow body.",
    finish: "Fight the whole way down to a full hang.",
  },
  pullup: {
    summary: "A strict pull from a dead hang until the chin clears the bar.",
    setup: "Pack the shoulders before the elbows bend.",
    finish: "No kip. Full hang at the bottom of every rep.",
  },
  "web-chest-to-bar": {
    summary: "Pull higher so the chest meets the bar, not just the chin.",
    setup: "Same hang as a pull-up, then drive the elbows down and back.",
    finish: "Touch the chest without craning the neck.",
  },
  "web-archer-pull": {
    summary: "Shift most of the load onto one arm while the other stays long.",
    setup: "Wide grip. Pull toward one hand as the other arm straightens.",
    finish: "Alternate sides. Keep the hips quiet.",
  },
  "web-one-arm-pull": {
    summary: "A strict pull-up on one arm. The free arm stays off the bar.",
    setup: "Build archer pulls and uneven hangs first.",
    finish: "Chin over the bar, then lower without a swing.",
  },
  "tuck-front-lever": {
    summary: "Hang with the body horizontal and the knees tucked to the chest.",
    setup: "Depress the scapulae and pull the bar toward the hips.",
    finish: "Hips stay level with the shoulders. No piked sag.",
  },
  "full-front-lever": {
    summary: "A straight, horizontal hang. Long levers make this much harder.",
    setup: "Open the tuck only after the hollow line is automatic.",
    finish: "Hold a rigid line. End the set when the hips drop.",
  },
  "muscle-up": {
    summary: "Pull, turn over the bar, and press to a support.",
    setup: "Need solid pull-ups and dips before chasing the transition.",
    finish: "A clean turnover beats a wild kip.",
  },
  dip: {
    summary: "Lower between parallel bars until the shoulders pass the elbows, then press up.",
    setup: "Lock out at the top with the shoulders down.",
    finish: "Stop depth if the front of the shoulder pinches.",
  },
  "ring-dip": {
    summary: "The same dip on rings, which demand more shoulder stability.",
    setup: "Turn the rings out at the top if the wrists allow.",
    finish: "Keep the rings close to the body through the press.",
  },
  "web-pike-pushup": {
    summary: "Hips high, head travels between the hands, then press back to the pike.",
    setup: "Walk the feet in until the load sits on the shoulders.",
    finish: "Elbows track back. Do not turn it into a regular push-up.",
  },
  "handstand-pushup": {
    summary: "Press the bodyweight overhead while inverted against a wall.",
    setup: "Chest-to-wall line, hands just outside the shoulders.",
    finish: "Full lockout. Bail if the line breaks.",
  },
  "wall-handstand": {
    summary: "Hold an inverted line with the wall as a balance aid.",
    setup: "Kick up with control. Push tall through the shoulders.",
    finish: "Ribs in, glutes tight. Come down before the wrists fade.",
  },
  "freestanding-handstand": {
    summary: "Balance upside down with no wall. Fingers steer the hold.",
    setup: "Own a wall handstand first, then practice kick-ups.",
    finish: "Short, quiet holds. Cartwheel or pike out safely.",
  },
  plank: {
    summary: "A rigid line from head to heel, usually on the forearms.",
    setup: "Elbows under shoulders, posterior pelvic tilt.",
    finish: "End the hold when the hips sag or pike.",
  },
  "hollow-body": {
    summary: "Lower back pressed down, arms and legs long, ribs knitted.",
    setup: "Lie on the floor and glue the lumbar spine down.",
    finish: "If the back arches, shorten the lever.",
  },
  "knee-raises": {
    summary: "Hang and lift the knees without swinging.",
    setup: "Dead hang, then curl the pelvis as the knees rise.",
    finish: "Lower slowly. No kip from the hips.",
  },
  "leg-raises": {
    summary: "Straight legs rise toward the bar from a hang.",
    setup: "Keep the knees locked and the shoulders packed.",
    finish: "Toes to bar is the target; stop if the swing starts.",
  },
  "web-tuck-lsit": {
    summary: "Support on the floor or bars with the knees tucked off the ground.",
    setup: "Depress the shoulders and lean slightly forward.",
    finish: "Hold without shrugging. Straighten one leg when ready.",
  },
  lsit: {
    summary: "Legs straight and parallel to the floor while the arms support the body.",
    setup: "Lock the knees and press the floor away.",
    finish: "Hips stay high enough that the heels clear.",
  },
  vsit: {
    summary: "Lift the straight legs above parallel from an L-sit.",
    setup: "Need a solid L-sit and open hamstrings.",
    finish: "Keep the chest proud. Do not round to fake height.",
  },
  "web-dragon-flag": {
    summary: "Shoulders stay on a bench while the body lowers as one rigid lever.",
    setup: "Grip behind the head. Lift to a vertical line first.",
    finish: "Lower slowly. Bend at the hips only as a regression.",
  },
  "air-squat": {
    summary: "Sit the hips down between the heels and stand tall.",
    setup: "Feet about hip width, toes slightly out.",
    finish: "Knees track the toes. Heels stay planted.",
  },
  "bulgarian-split-squat": {
    summary: "Rear foot elevated, front leg does the work.",
    setup: "Long enough stance that the front heel stays down.",
    finish: "Drop the back knee, then drive through the front mid-foot.",
  },
  "pistol-squat": {
    summary: "A full squat on one leg with the other leg reaching forward.",
    setup: "Hold a support if the heel lifts or the knee caves.",
    finish: "Stand without the free foot tapping down.",
  },
  "shrimp-squat": {
    summary: "Single-leg squat with the rear shin held or reaching back.",
    setup: "Stay tall through the torso as the working knee bends.",
    finish: "Touch the rear knee lightly, then stand.",
  },
  "web-dragon-squat": {
    summary: "A pistol variation that wraps the free leg behind the standing leg.",
    setup: "Own pistols first. Use a support while learning the wrap.",
    finish: "Keep the standing heel down through the squat.",
  },
  "web-elbow-lever": {
    summary: "Balance the body horizontally with the elbows braced on the abdomen.",
    setup: "Lean forward until the feet float, then extend one leg.",
    finish: "Look slightly ahead. Soft elbows dump the lever.",
  },
  "web-human-flag": {
    summary: "Hold the body sideways off a vertical pole.",
    setup: "Bottom arm pushes, top arm pulls, body stays stacked.",
    finish: "Start with a tucked flag. Open the legs only when the line holds.",
  },
};

export function guideForSkill(skillId: string): SkillGuide | null {
  return SKILL_GUIDES[skillId] ?? null;
}

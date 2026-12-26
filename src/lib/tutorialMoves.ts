import type { FormMovementId } from "@/lib/pose";

export type TutorialMove =
  | "pull-up"
  | "push-up"
  | "dip"
  | "squat"
  | "plank"
  | "pike-push-up"
  | "l-sit"
  | "handstand"
  | "pistol";

export const CORE_TUTORIAL_MOVES: { id: TutorialMove; label: string }[] = [
  { id: "push-up", label: "Push-ups" },
  { id: "squat", label: "Squats" },
  { id: "pull-up", label: "Pull-ups" },
  { id: "plank", label: "Plank" },
  { id: "dip", label: "Dips" },
  { id: "pike-push-up", label: "Pike Push-ups" },
];

export const TARGET_MUSCLES: Partial<
  Record<TutorialMove, { primary: string[]; secondary: string[] }>
> = {
  "push-up": { primary: ["Chest", "Triceps"], secondary: ["Front delts", "Core"] },
  squat: { primary: ["Quads", "Glutes"], secondary: ["Hamstrings", "Core"] },
  "pull-up": { primary: ["Lats", "Biceps"], secondary: ["Rear delts", "Core"] },
  plank: { primary: ["Core", "Shoulders"], secondary: ["Glutes", "Quads"] },
  dip: { primary: ["Triceps", "Chest"], secondary: ["Front delts", "Core"] },
  "pike-push-up": { primary: ["Delts", "Triceps"], secondary: ["Upper chest", "Core"] },
};

export function movementPhaseLabel(move: TutorialMove, phase: number): string {
  if (move === "plank" || move === "l-sit") return "Isometric · Hold";
  if (phase < 0.22) return "Eccentric · Lowering";
  if (phase < 0.38) return "Bottom · Pause";
  if (phase < 0.78) return "Concentric · Drive";
  return "Lockout";
}

export function formMovementIdFromTutorial(move: TutorialMove): FormMovementId | null {
  if (move === "l-sit" || move === "handstand" || move === "pistol") return null;
  return move;
}

export function moveForNode(nodeId: string, track: string): TutorialMove {
  if (nodeId.includes("vsit") || nodeId === "vsit") return "l-sit";
  if (nodeId.includes("front-lever") || nodeId.includes("front_lever")) return "plank";
  if (nodeId.includes("pike") || nodeId.includes("hspu")) return "pike-push-up";
  if (nodeId.includes("plank")) return "plank";
  if (nodeId.includes("l-sit") || nodeId.includes("lsit")) return "l-sit";
  if (nodeId.includes("handstand") || nodeId.includes("hs")) return "handstand";
  if (nodeId.includes("pistol")) return "pistol";
  if (nodeId.includes("squat") || track === "legs") return "squat";
  if (nodeId.includes("dip")) return "dip";
  if (track === "push") return "push-up";
  return "pull-up";
}

/** True when the 3D rig is a stand-in (e.g. front lever → plank hold). */
export function isProxiedTutorialRig(nodeId: string, renderedMove: TutorialMove): boolean {
  const id = nodeId.toLowerCase();
  if ((id.includes("front-lever") || id.includes("front_lever")) && renderedMove === "plank") {
    return true;
  }
  if ((id.includes("vsit") || id === "vsit") && renderedMove === "l-sit") {
    return true;
  }
  return false;
}

export function highlightForMove(move: TutorialMove): string {
  if (move === "l-sit" || move === "pistol" || move === "squat" || move === "plank") {
    return "hip";
  }
  return "elbow";
}
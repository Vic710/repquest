import * as THREE from "three";
import { musclesForBone, type MuscleMapEntry } from "@/lib/skillMuscles";

const PRIMARY = new THREE.Color("#ea580c");
const SECONDARY = new THREE.Color("#d97706");
const IDLE = new THREE.Color("#c4b8a8");

function strongestBoneName(
  mesh: THREE.SkinnedMesh,
  vertexIndex: number,
): string | null {
  const joints = mesh.geometry.getAttribute("skinIndex");
  const weights = mesh.geometry.getAttribute("skinWeight");
  if (!joints || !weights) return null;
  let best = 0;
  let bestWeight = -1;
  for (let slot = 0; slot < 4; slot += 1) {
    const weight = weights.getComponent(vertexIndex, slot);
    if (weight > bestWeight) {
      bestWeight = weight;
      best = joints.getComponent(vertexIndex, slot);
    }
  }
  return mesh.skeleton.bones[best]?.name ?? null;
}

export function applyMuscleHighlight(
  root: THREE.Object3D,
  muscles: MuscleMapEntry | null,
): void {
  if (!muscles) return;
  const primary = new Set(muscles.primary);
  const secondary = new Set(muscles.secondary);

  root.traverse((child) => {
    if (!(child instanceof THREE.SkinnedMesh)) return;
    const geometry = child.geometry;
    const position = geometry.getAttribute("position");
    if (!position) return;
    const colors = new Float32Array(position.count * 3);
    for (let index = 0; index < position.count; index += 1) {
      const bone = strongestBoneName(child, index);
      const mapped = bone ? musclesForBone(bone) : [];
      const color = mapped.some((id) => primary.has(id))
        ? PRIMARY
        : mapped.some((id) => secondary.has(id))
          ? SECONDARY
          : IDLE;
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    for (const material of materials) {
      if (material && "vertexColors" in material) {
        material.vertexColors = true;
        material.needsUpdate = true;
      }
    }
  });
}

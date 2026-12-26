import { writeFile } from "node:fs/promises";

const SOURCE =
  "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";

const response = await fetch(SOURCE);
if (!response.ok) {
  throw new Error(`Failed to download exercise DB: ${response.status}`);
}

const exercises = await response.json();
const bodyOnly = exercises
  .filter((exercise) => exercise.equipment === "body only")
  .map((exercise) => ({
    id: exercise.id,
    name: exercise.name,
    level: exercise.level,
    category: exercise.category,
    primaryMuscles: exercise.primaryMuscles ?? [],
    secondaryMuscles: exercise.secondaryMuscles ?? [],
    instructions: exercise.instructions ?? [],
  }));

await writeFile(
  new URL("../src/data/bodyweight-corpus.json", import.meta.url),
  `${JSON.stringify(bodyOnly)}\n`,
);

console.log(`Wrote ${bodyOnly.length} body-only exercises`);

// Copies the exercises Forge uses from Free Exercise DB (public domain, Unlicense) into the app,
// so their photos and instructions work offline and load from Forge's own address.
// Source: https://github.com/yuhonas/free-exercise-db
import { mkdirSync, writeFileSync } from 'node:fs';

const SOURCE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main';
const IDS = [
  // Chest
  'Barbell_Bench_Press_-_Medium_Grip', 'Leverage_Incline_Chest_Press', 'Incline_Dumbbell_Press', 'Dumbbell_Flyes', 'Cable_Crossover',
  // Shoulders
  'Leverage_Shoulder_Press', 'Barbell_Shoulder_Press', 'Side_Lateral_Raise', 'Reverse_Flyes', 'Face_Pull',
  // Arms
  'Triceps_Pushdown', 'Standing_Dumbbell_Triceps_Extension', 'Dips_-_Triceps_Version', 'Dumbbell_Bicep_Curl', 'Hammer_Curls',
  'One_Arm_Dumbbell_Preacher_Curl', 'Palms-Up_Barbell_Wrist_Curl_Over_A_Bench',
  // Back
  'Wide-Grip_Lat_Pulldown', 'Underhand_Cable_Pulldowns', 'Straight-Arm_Pulldown', 'Pullups', 'Seated_Cable_Rows', 'Bent_Over_Barbell_Row',
  'Dumbbell_Shrug', 'Hyperextensions_Back_Extensions',
  // Legs
  'Barbell_Squat', 'Dumbbell_Squat', 'Leg_Press', 'Leg_Extensions', 'Lying_Leg_Curls', 'Seated_Leg_Curl', 'Romanian_Deadlift',
  'Barbell_Hip_Thrust', 'Thigh_Adductor', 'Thigh_Abductor', 'Standing_Calf_Raises', 'Standing_Dumbbell_Calf_Raise',
  // Core
  'Cable_Crunch', 'Hanging_Leg_Raise', 'Plank',
];

const all = await (await fetch(`${SOURCE}/dist/exercises.json`)).json();
const library = IDS.map((id) => {
  const entry = all.find((e) => e.id === id);
  if (!entry) throw new Error(`Not in Free Exercise DB: ${id}`);
  return {
    id,
    name: entry.name,
    equipment: entry.equipment ?? 'other',
    level: entry.level,
    primary: entry.primaryMuscles,
    secondary: entry.secondaryMuscles,
    instructions: entry.instructions,
    images: entry.images.length,
  };
});

writeFileSync('src/lib/seed/exerciseLibrary.json', `${JSON.stringify(library, null, 1)}\n`);

let bytes = 0;
for (const { id } of library) {
  mkdirSync(`public/exercises/${id}`, { recursive: true });
  for (const image of all.find((e) => e.id === id).images) {
    const response = await fetch(`${SOURCE}/exercises/${image}`);
    if (!response.ok) throw new Error(`Image missing: ${image}`);
    const data = Buffer.from(await response.arrayBuffer());
    bytes += data.length;
    writeFileSync(`public/exercises/${image}`, data);
  }
}
console.log(`${library.length} exercises, ${Math.round(bytes / 1024)} KB of photos`);

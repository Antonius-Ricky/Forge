import type { Plan } from '../calc/plan';

export interface SeedExercise {
  id: string;
  name: string;
  repMin: number;
  repMax: number;
  stepKg: number;
  /** Free Exercise DB entry with the photos, instructions and muscles. */
  libraryId: string;
}

export const STARTER_EXERCISES: readonly SeedExercise[] = [
  { id: 'ex-bench-press', name: 'Bench press', repMin: 6, repMax: 10, stepKg: 2.5, libraryId: 'Barbell_Bench_Press_-_Medium_Grip' },
  { id: 'ex-overhead-press', name: 'Overhead press', repMin: 6, repMax: 10, stepKg: 2.5, libraryId: 'Barbell_Shoulder_Press' },
  { id: 'ex-incline-dumbbell-press', name: 'Incline dumbbell press', repMin: 8, repMax: 12, stepKg: 2, libraryId: 'Incline_Dumbbell_Press' },
  { id: 'ex-lateral-raise', name: 'Lateral raise', repMin: 12, repMax: 15, stepKg: 1, libraryId: 'Side_Lateral_Raise' },
  { id: 'ex-triceps-pushdown', name: 'Triceps pushdown', repMin: 10, repMax: 15, stepKg: 2.5, libraryId: 'Triceps_Pushdown' },
  { id: 'ex-lat-pulldown', name: 'Lat pulldown', repMin: 8, repMax: 12, stepKg: 2.5, libraryId: 'Wide-Grip_Lat_Pulldown' },
  { id: 'ex-barbell-row', name: 'Barbell row', repMin: 6, repMax: 10, stepKg: 2.5, libraryId: 'Bent_Over_Barbell_Row' },
  { id: 'ex-seated-cable-row', name: 'Seated cable row', repMin: 8, repMax: 12, stepKg: 2.5, libraryId: 'Seated_Cable_Rows' },
  { id: 'ex-face-pull', name: 'Face pull', repMin: 12, repMax: 15, stepKg: 2.5, libraryId: 'Face_Pull' },
  { id: 'ex-biceps-curl', name: 'Biceps curl', repMin: 8, repMax: 12, stepKg: 1, libraryId: 'Dumbbell_Bicep_Curl' },
  { id: 'ex-squat', name: 'Squat', repMin: 5, repMax: 8, stepKg: 2.5, libraryId: 'Barbell_Squat' },
  { id: 'ex-romanian-deadlift', name: 'Romanian deadlift', repMin: 8, repMax: 10, stepKg: 2.5, libraryId: 'Romanian_Deadlift' },
  { id: 'ex-leg-press', name: 'Leg press', repMin: 10, repMax: 12, stepKg: 5, libraryId: 'Leg_Press' },
  { id: 'ex-leg-curl', name: 'Leg curl', repMin: 10, repMax: 15, stepKg: 2.5, libraryId: 'Lying_Leg_Curls' },
  { id: 'ex-calf-raise', name: 'Calf raise', repMin: 10, repMax: 15, stepKg: 2.5, libraryId: 'Standing_Calf_Raises' },
];

/** Exercises from Amory's Hevy plan that the starter list does not have. */
export const HEVY_EXERCISES: readonly SeedExercise[] = [
  { id: 'ex-incline-chest-press-machine', name: 'Incline chest press (machine)', repMin: 8, repMax: 12, stepKg: 2.5, libraryId: 'Leverage_Incline_Chest_Press' },
  { id: 'ex-shoulder-press-machine', name: 'Shoulder press (machine)', repMin: 8, repMax: 12, stepKg: 2.5, libraryId: 'Leverage_Shoulder_Press' },
  { id: 'ex-triceps-extension-db', name: 'Triceps extension (dumbbell)', repMin: 12, repMax: 15, stepKg: 1, libraryId: 'Standing_Dumbbell_Triceps_Extension' },
  { id: 'ex-leg-extension', name: 'Leg extension (machine)', repMin: 12, repMax: 15, stepKg: 2.5, libraryId: 'Leg_Extensions' },
  { id: 'ex-calf-raise-db', name: 'Standing calf raise (dumbbell)', repMin: 12, repMax: 15, stepKg: 1, libraryId: 'Standing_Dumbbell_Calf_Raise' },
  { id: 'ex-squat-db', name: 'Squat (dumbbell)', repMin: 12, repMax: 15, stepKg: 1, libraryId: 'Dumbbell_Squat' },
  { id: 'ex-straight-arm-pulldown', name: 'Straight-arm lat pulldown (cable)', repMin: 8, repMax: 12, stepKg: 2.5, libraryId: 'Straight-Arm_Pulldown' },
  { id: 'ex-reverse-grip-pulldown', name: 'Reverse-grip lat pulldown (cable)', repMin: 8, repMax: 12, stepKg: 2.5, libraryId: 'Underhand_Cable_Pulldowns' },
  { id: 'ex-rear-delt-fly', name: 'Rear delt reverse fly (dumbbell)', repMin: 10, repMax: 15, stepKg: 1, libraryId: 'Reverse_Flyes' },
  { id: 'ex-shrug-db', name: 'Shrug (dumbbell)', repMin: 12, repMax: 15, stepKg: 2, libraryId: 'Dumbbell_Shrug' },
  { id: 'ex-preacher-curl-db', name: 'Preacher curl (dumbbell)', repMin: 8, repMax: 12, stepKg: 1, libraryId: 'One_Arm_Dumbbell_Preacher_Curl' },
  { id: 'ex-hammer-curl', name: 'Hammer curl (dumbbell)', repMin: 12, repMax: 15, stepKg: 1, libraryId: 'Hammer_Curls' },
];

export const SEED_EXERCISES: readonly SeedExercise[] = [...STARTER_EXERCISES, ...HEVY_EXERCISES];

const item = (exerciseId: string, sets: number, reps: number) => ({ exerciseId, sets, reps });

/** Amory's Hevy plan: Monday, Tuesday, Wednesday and Friday, with rest on the other days. */
export const HEVY_PLAN: Plan = {
  routines: [
    {
      id: 'r-upper',
      name: 'Upper body',
      items: [
        item('ex-bench-press', 4, 8),
        item('ex-incline-chest-press-machine', 4, 8),
        item('ex-lateral-raise', 4, 12),
        item('ex-seated-cable-row', 4, 8),
        item('ex-biceps-curl', 4, 8),
        item('ex-triceps-pushdown', 4, 8),
      ],
    },
    {
      id: 'r-legs-back',
      name: 'Legs and back',
      items: [
        item('ex-leg-extension', 1, 12),
        item('ex-calf-raise-db', 1, 12),
        item('ex-leg-curl', 1, 8),
        item('ex-squat-db', 1, 12),
        item('ex-lat-pulldown', 1, 12),
        item('ex-seated-cable-row', 1, 12),
      ],
    },
    {
      id: 'r-push',
      name: 'Push',
      items: [
        item('ex-bench-press', 1, 8),
        item('ex-incline-chest-press-machine', 1, 8),
        item('ex-shoulder-press-machine', 1, 8),
        item('ex-lateral-raise', 1, 8),
        item('ex-triceps-pushdown', 1, 8),
        item('ex-triceps-extension-db', 1, 12),
      ],
    },
    {
      id: 'r-pull',
      name: 'Pull',
      items: [
        item('ex-lat-pulldown', 1, 8),
        item('ex-seated-cable-row', 1, 8),
        item('ex-straight-arm-pulldown', 1, 8),
        item('ex-reverse-grip-pulldown', 1, 8),
        item('ex-rear-delt-fly', 1, 10),
        item('ex-shrug-db', 1, 12),
        item('ex-preacher-curl-db', 1, 8),
        item('ex-hammer-curl', 1, 12),
      ],
    },
  ],
  week: ['r-upper', 'r-legs-back', 'r-push', null, 'r-pull', null, null],
  today: null,
};

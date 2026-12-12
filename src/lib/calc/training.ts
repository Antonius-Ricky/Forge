export const DAY_TYPES = ['push', 'pull', 'legs', 'rest'] as const;
export type DayType = (typeof DAY_TYPES)[number];

export const DAY_LABELS: Record<DayType, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  rest: 'Rest',
};

/** The rotation is pinned to one date: on anchorDate the split is at order[anchorIndex]. */
export interface Split {
  order: DayType[];
  anchorDate: string;
  anchorIndex: number;
}

export interface SetEntry {
  kg: number;
  reps: number;
}

export interface WorkoutLike {
  date: string;
  exercises: { exerciseId: string; sets: SetEntry[] }[];
}

const utcDay = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

/** Whole days from a to b, unaffected by daylight-saving changes. */
export function daysBetween(a: string, b: string): number {
  return Math.round(utcDay(b) - utcDay(a));
}

export function splitIndexOn(split: Split, date: string): number {
  const length = split.order.length;
  const index = (split.anchorIndex + daysBetween(split.anchorDate, date)) % length;
  return (index + length) % length;
}

export function dayTypeOn(split: Split, date: string): DayType {
  return split.order[splitIndexOn(split, date)];
}

/** The most recent earlier workout that has sets for this exercise. */
export function lastSession(
  workouts: readonly WorkoutLike[],
  exerciseId: string,
  before: string,
): { date: string; sets: SetEntry[] } | null {
  let best: { date: string; sets: SetEntry[] } | null = null;
  for (const workout of workouts) {
    if (workout.date >= before || (best && workout.date <= best.date)) continue;
    const sets = workout.exercises.find((e) => e.exerciseId === exerciseId)?.sets ?? [];
    if (sets.length > 0) best = { date: workout.date, sets };
  }
  return best;
}

/**
 * Double progression: when every set at the working weight reached the top of the rep range,
 * add one step; otherwise stay and aim for more reps.
 */
export function nextStep(
  sets: readonly SetEntry[],
  repMax: number,
  stepKg: number,
): { kg: number; increase: boolean } | null {
  if (sets.length === 0) return null;
  const working = Math.max(...sets.map((set) => set.kg));
  const atWorking = sets.filter((set) => set.kg === working);
  const increase = atWorking.every((set) => set.reps >= repMax);
  return { kg: increase ? Math.round((working + stepKg) * 100) / 100 : working, increase };
}

/** Estimated one-rep max (Epley). */
export function estimatedMax(set: SetEntry): number {
  return set.kg * (1 + set.reps / 30);
}

export interface Bests {
  kg: number;
  estimatedMax: number;
}

export function bestsFor(workouts: readonly WorkoutLike[], exerciseId: string): Bests | null {
  let found = false;
  let kg = 0;
  let max = 0;
  for (const workout of workouts) {
    for (const set of workout.exercises.find((e) => e.exerciseId === exerciseId)?.sets ?? []) {
      found = true;
      kg = Math.max(kg, set.kg);
      max = Math.max(max, estimatedMax(set));
    }
  }
  return found ? { kg, estimatedMax: max } : null;
}

/** Which record a new set beats. Nothing on the first set ever logged, since every number would count. */
export function recordFor(set: SetEntry, bests: Bests | null): 'kg' | 'estimatedMax' | null {
  if (!bests || set.kg <= 0) return null;
  if (set.kg > bests.kg) return 'kg';
  if (estimatedMax(set) > bests.estimatedMax + 1e-9) return 'estimatedMax';
  return null;
}

export function formatKg(kg: number): string {
  return String(Math.round(kg * 100) / 100);
}

/** "60 kg × 10, 10, 9" when the weight is the same, otherwise "60 × 10, 62.5 × 8". */
export function formatSets(sets: readonly SetEntry[]): string {
  if (sets.length === 0) return '';
  if (sets.every((set) => set.kg === sets[0].kg)) {
    return `${formatKg(sets[0].kg)} kg × ${sets.map((set) => set.reps).join(', ')}`;
  }
  return sets.map((set) => `${formatKg(set.kg)} × ${set.reps}`).join(', ');
}

import libraryData from '../seed/exerciseLibrary.json';
import { addDays } from './dates';
import { daysBetween, type WorkoutLike } from './training';

export interface LibraryExercise {
  id: string;
  name: string;
  equipment: string;
  level: string;
  primary: string[];
  secondary: string[];
  instructions: string[];
  images: number;
}

export const LIBRARY: readonly LibraryExercise[] = libraryData;

export function libraryEntry(id: string | null | undefined): LibraryExercise | null {
  return id ? (LIBRARY.find((entry) => entry.id === id) ?? null) : null;
}

/** Photos are served by Forge itself, copied from Free Exercise DB. */
export const exerciseImage = (id: string, frame: number) => `/exercises/${id}/${frame}.jpg`;

/** Display groups, in body order. Free Exercise DB names map onto them. */
export const MUSCLES = [
  { key: 'chest', label: 'Chest', from: ['chest'] },
  { key: 'shoulders', label: 'Shoulders', from: ['shoulders'] },
  { key: 'triceps', label: 'Triceps', from: ['triceps'] },
  { key: 'biceps', label: 'Biceps', from: ['biceps'] },
  { key: 'forearms', label: 'Forearms', from: ['forearms'] },
  { key: 'lats', label: 'Lats', from: ['lats'] },
  { key: 'upperBack', label: 'Upper back', from: ['middle back'] },
  { key: 'traps', label: 'Traps', from: ['traps', 'neck'] },
  { key: 'lowerBack', label: 'Lower back', from: ['lower back'] },
  { key: 'abs', label: 'Abs', from: ['abdominals'] },
  { key: 'glutes', label: 'Glutes', from: ['glutes', 'abductors'] },
  { key: 'quads', label: 'Quads', from: ['quadriceps'] },
  { key: 'hamstrings', label: 'Hamstrings', from: ['hamstrings'] },
  { key: 'adductors', label: 'Inner thighs', from: ['adductors'] },
  { key: 'calves', label: 'Calves', from: ['calves'] },
] as const;

export type Muscle = (typeof MUSCLES)[number]['key'];

/** Weekly hard sets many coaches aim for per muscle; a guide, not a rule. */
export const WEEKLY_SETS = { low: 10, high: 20 } as const;

/** Muscles that matter most for an all-round program; suggestions skip the small extras until these are covered. */
const MAJOR: readonly Muscle[] = ['chest', 'lats', 'upperBack', 'shoulders', 'quads', 'hamstrings', 'glutes', 'triceps', 'biceps', 'calves', 'abs'];

export function musclesOf(entry: LibraryExercise | null): { primary: Muscle[]; secondary: Muscle[] } {
  const map = (names: string[]) =>
    [...new Set(names.flatMap((name) => MUSCLES.filter((m) => (m.from as readonly string[]).includes(name)).map((m) => m.key)))];
  if (!entry) return { primary: [], secondary: [] };
  const primary = map(entry.primary);
  return { primary, secondary: map(entry.secondary).filter((m) => !primary.includes(m)) };
}

export interface ExerciseLink {
  id: string;
  libraryId: string | null;
}

/** Sets per muscle between two dates: a full set for each main muscle, half a set for each helper. */
export function setsPerMuscle(
  workouts: readonly WorkoutLike[],
  exercises: readonly ExerciseLink[],
  from: string,
  to: string,
): Record<Muscle, number> {
  const totals = Object.fromEntries(MUSCLES.map((m) => [m.key, 0])) as Record<Muscle, number>;
  for (const workout of workouts) {
    if (workout.date < from || workout.date > to) continue;
    for (const entry of workout.exercises) {
      const link = exercises.find((e) => e.id === entry.exerciseId);
      const { primary, secondary } = musclesOf(libraryEntry(link?.libraryId));
      for (const muscle of primary) totals[muscle] += entry.sets.length;
      for (const muscle of secondary) totals[muscle] += entry.sets.length / 2;
    }
  }
  return totals;
}

/** The last date each muscle was the main target of a logged set, or with `helpers`, worked at all. */
export function lastTrained(
  workouts: readonly WorkoutLike[],
  exercises: readonly ExerciseLink[],
  helpers = false,
): Partial<Record<Muscle, string>> {
  const last: Partial<Record<Muscle, string>> = {};
  for (const workout of workouts) {
    for (const entry of workout.exercises) {
      if (entry.sets.length === 0) continue;
      const link = exercises.find((e) => e.id === entry.exerciseId);
      const { primary, secondary } = musclesOf(libraryEntry(link?.libraryId));
      for (const muscle of helpers ? [...primary, ...secondary] : primary) {
        if (!last[muscle] || workout.date > last[muscle]!) last[muscle] = workout.date;
      }
    }
  }
  return last;
}

export interface Suggestion {
  muscle: Muscle;
  label: string;
  /** Null when never trained. */
  daysSince: number | null;
  /** One of your own exercises when you have one for this muscle, else a library exercise. */
  exerciseId: string | null;
  libraryId: string;
  name: string;
}

/**
 * Major muscles not trained as a main target for `afterDays` days or more, longest first.
 * Each comes with an exercise to add, preferring one you already have.
 */
export function suggestions(
  workouts: readonly WorkoutLike[],
  exercises: readonly (ExerciseLink & { name: string })[],
  today: string,
  afterDays = 7,
  limit = 3,
): Suggestion[] {
  const last = lastTrained(workouts, exercises);
  const since = addDays(today, -afterDays);
  return MAJOR.flatMap((muscle) => {
    const date = last[muscle];
    if (date && date > since) return [];
    const own = exercises.find((e) => musclesOf(libraryEntry(e.libraryId)).primary[0] === muscle);
    const fromLibrary = LIBRARY.find((entry) => musclesOf(entry).primary[0] === muscle);
    const libraryId = own?.libraryId ?? fromLibrary?.id;
    if (!libraryId) return [];
    return [{
      muscle,
      label: MUSCLES.find((m) => m.key === muscle)!.label,
      daysSince: date ? daysBetween(date, today) : null,
      exerciseId: own?.id ?? null,
      libraryId,
      name: own?.name ?? fromLibrary!.name,
    }];
  })
    .sort((a, b) => (b.daysSince ?? 1e9) - (a.daysSince ?? 1e9))
    .slice(0, limit);
}

export type Recovery = 'tired' | 'recovering' | 'ready';

/** Days a muscle needs after a session: about 72 hours after 6+ sets, 48 after 3 to 5, 24 after less. */
export function restDaysFor(load: number): number {
  return load >= 6 ? 3 : load >= 3 ? 2 : 1;
}

export interface MuscleRecovery {
  status: Recovery;
  /** The first date the muscle counts as rested again; null when it already is. */
  readyOn: string | null;
  /** The last date the muscle was worked, main or helper. */
  last: string | null;
}

/**
 * Recovery per muscle from the last few days of sets (main muscle 1, helper 0.5 per set).
 * Two or more days still to go is tired, one day is recovering.
 */
export function recovery(
  workouts: readonly WorkoutLike[],
  exercises: readonly ExerciseLink[],
  today: string,
): Record<Muscle, MuscleRecovery> {
  const result = Object.fromEntries(
    MUSCLES.map((m) => [m.key, { status: 'ready', readyOn: null, last: null } as MuscleRecovery]),
  ) as Record<Muscle, MuscleRecovery>;
  const since = addDays(today, -3);
  for (const workout of workouts) {
    if (workout.date > today) continue;
    const load = setsPerMuscle([workout], exercises, workout.date, workout.date);
    for (const { key } of MUSCLES) {
      if (load[key] === 0) continue;
      const current = result[key];
      if (!current.last || workout.date > current.last) current.last = workout.date;
      if (workout.date < since) continue;
      const readyOn = addDays(workout.date, restDaysFor(load[key]));
      if (readyOn <= today) continue;
      if (!current.readyOn || readyOn > current.readyOn) current.readyOn = readyOn;
    }
  }
  for (const { key } of MUSCLES) {
    const current = result[key];
    if (!current.readyOn) continue;
    current.status = daysBetween(today, current.readyOn) >= 2 ? 'tired' : 'recovering';
  }
  return result;
}

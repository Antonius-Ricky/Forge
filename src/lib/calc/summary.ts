import { bestsFor, estimatedMax, lastSession, type SetEntry, type WorkoutLike } from './training';

export interface SummaryExercise {
  exerciseId: string;
  name: string;
  sets: number;
  volume: number;
  /** Today's set with the highest estimated max. */
  top: SetEntry;
  heaviest: number;
  last: { date: string; volume: number; top: SetEntry } | null;
  record: 'kg' | 'estimatedMax' | null;
}

export interface WorkoutSummary {
  minutes: number | null;
  sets: number;
  volume: number;
  exercises: SummaryExercise[];
  records: number;
}

const volumeOf = (sets: readonly SetEntry[]) => sets.reduce((sum, set) => sum + set.kg * set.reps, 0);
const topOf = (sets: readonly SetEntry[]) =>
  sets.reduce((best, set) => (estimatedMax(set) > estimatedMax(best) ? set : best), sets[0]);

/** Whole minutes between the first logged set and the finish; null when either time is missing or odd. */
export function durationMinutes(startedAt: number | null, finishedAt: number | null): number | null {
  if (startedAt === null || finishedAt === null || finishedAt < startedAt) return null;
  const minutes = Math.round((finishedAt - startedAt) / 60_000);
  return minutes <= 24 * 60 ? minutes : null;
}

export interface NamedWorkout extends WorkoutLike {
  exercises: { exerciseId: string; name: string; sets: SetEntry[] }[];
}

/** One day's workout, each lift compared with the last session before it and with all earlier records. */
export function summarize(
  workouts: readonly NamedWorkout[],
  date: string,
  times: { startedAt: number | null; finishedAt: number | null } = { startedAt: null, finishedAt: null },
): WorkoutSummary | null {
  const workout = workouts.find((w) => w.date === date);
  if (!workout) return null;
  const earlier = workouts.filter((w) => w.date < date);
  const exercises = workout.exercises
    .filter((entry) => entry.sets.length > 0)
    .map((entry): SummaryExercise => {
      const top = topOf(entry.sets);
      const previous = lastSession(workouts, entry.exerciseId, date);
      const bests = bestsFor(earlier, entry.exerciseId);
      const heaviest = Math.max(...entry.sets.map((set) => set.kg));
      let record: SummaryExercise['record'] = null;
      if (bests && heaviest > 0) {
        if (heaviest > bests.kg) record = 'kg';
        else if (estimatedMax(top) > bests.estimatedMax + 1e-9) record = 'estimatedMax';
      }
      return {
        exerciseId: entry.exerciseId,
        name: entry.name,
        sets: entry.sets.length,
        volume: volumeOf(entry.sets),
        top,
        heaviest,
        last: previous ? { date: previous.date, volume: volumeOf(previous.sets), top: topOf(previous.sets) } : null,
        record,
      };
    });
  return {
    minutes: durationMinutes(times.startedAt, times.finishedAt),
    sets: exercises.reduce((sum, e) => sum + e.sets, 0),
    volume: exercises.reduce((sum, e) => sum + e.volume, 0),
    exercises,
    records: exercises.filter((e) => e.record).length,
  };
}

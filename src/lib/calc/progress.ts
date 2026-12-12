import { addDays, dateFromKey } from './dates';
import { daysBetween, estimatedMax, type WorkoutLike } from './training';

export interface Point {
  date: string;
  value: number;
}

export const MEASUREMENTS = [
  { key: 'waist', label: 'Waist' },
  { key: 'chest', label: 'Chest' },
  { key: 'hips', label: 'Hips' },
  { key: 'arm', label: 'Upper arm' },
  { key: 'thigh', label: 'Thigh' },
  { key: 'neck', label: 'Neck' },
] as const;

export type MeasurementKey = (typeof MEASUREMENTS)[number]['key'];
export type Measurements = Partial<Record<MeasurementKey, number>>;

export const MEASUREMENT_KEYS: readonly MeasurementKey[] = MEASUREMENTS.map((m) => m.key);
export const MEASUREMENT_CM = { min: 10, max: 300 } as const;

/** For each point, the mean of every value in the 7 calendar days ending on its date. */
export function rollingAverage(points: readonly Point[], days = 7): Point[] {
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((point) => {
    const from = addDays(point.date, 1 - days);
    const window = sorted.filter((p) => p.date >= from && p.date <= point.date);
    const mean = window.reduce((sum, p) => sum + p.value, 0) / window.length;
    return { date: point.date, value: Math.round(mean * 10) / 10 };
  });
}

export interface Streak {
  /** Calendar days from the first workout of the streak to the last day still on track. */
  days: number;
  workouts: number;
}

/**
 * Rest days keep the streak alive as long as no gap is longer than the split's longest rest.
 * Today never breaks it: there is still time to train.
 */
export function trainingStreak(workoutDates: readonly string[], today: string, allowedGap: number): Streak {
  const trained = new Set(workoutDates.filter((date) => date <= today));
  let cursor = trained.has(today) ? today : addDays(today, -1);
  const end = cursor;
  let gap = 0;
  let start: string | null = null;
  let workouts = 0;
  // A streak can only reach back as far as the oldest workout.
  const oldest = [...trained].sort()[0];
  while (oldest && cursor >= oldest) {
    if (trained.has(cursor)) {
      start = cursor;
      workouts += 1;
      gap = 0;
    } else {
      gap += 1;
      if (gap > allowedGap) break;
    }
    cursor = addDays(cursor, -1);
  }
  if (!start) return { days: 0, workouts: 0 };
  return { days: daysBetween(start, end) + 1, workouts };
}

export interface ProteinDay {
  date: string;
  eaten: number;
  target: number | null;
}

export const reachedTarget = (day: ProteinDay): boolean => day.target !== null && day.target > 0 && day.eaten >= day.target;

/** Days in a row that reached that day's saved target. Today only counts once it is reached. */
export function proteinStreak(days: readonly ProteinDay[], today: string): number {
  const hit = new Set(days.filter(reachedTarget).map((day) => day.date));
  let cursor = hit.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (hit.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export interface SessionBest {
  date: string;
  estimatedMax: number;
  kg: number;
  reps: number;
}

/** The set with the best estimated max from each session of one exercise, oldest first. */
export function sessionBests(workouts: readonly WorkoutLike[], exerciseId: string): SessionBest[] {
  return workouts
    .flatMap((workout) => {
      const sets = workout.exercises.find((e) => e.exerciseId === exerciseId)?.sets ?? [];
      if (sets.length === 0) return [];
      const best = sets.reduce((a, b) => (estimatedMax(b) > estimatedMax(a) ? b : a));
      return [{ date: workout.date, estimatedMax: Math.round(estimatedMax(best) * 10) / 10, kg: best.kg, reps: best.reps }];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Round tick values covering min to max, about `count` of them. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.02);
    return niceTicks(min - pad, max + pad, count);
  }
  const raw = (max - min) / Math.max(1, count - 1);
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? 10 * power;
  const first = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let value = first; value < max + step - 1e-9; value += step) {
    ticks.push(Math.round(value * 1000) / 1000);
  }
  return ticks;
}

/** Weeks of a month, Monday first. Days outside the month are null. */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= length; day += 1) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push(key);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export const shortDate = (key: string): string =>
  dateFromKey(key).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

export const longDate = (key: string): string =>
  dateFromKey(key).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

/** Total weight moved (kg × reps) per calendar week, Monday first, including empty weeks as 0. */
export function weeklyVolume(workouts: readonly WorkoutLike[], today: string, weeks: number): Point[] {
  const dayIndex = (dateFromKey(today).getDay() + 6) % 7;
  const thisMonday = addDays(today, -dayIndex);
  const starts = Array.from({ length: weeks }, (_, i) => addDays(thisMonday, -7 * (weeks - 1 - i)));
  return starts.map((start) => {
    const end = addDays(start, 6);
    const value = workouts
      .filter((w) => w.date >= start && w.date <= end)
      .reduce((sum, w) => sum + w.exercises.reduce((s, e) => s + e.sets.reduce((t, set) => t + set.kg * set.reps, 0), 0), 0);
    return { date: start, value: Math.round(value) };
  });
}

export interface ExerciseRecord {
  exerciseId: string;
  heaviest: { kg: number; reps: number; date: string };
  bestMax: { value: number; kg: number; reps: number; date: string };
  /** The date of the newer of the two records. */
  latest: string;
}

/** Each exercise's heaviest set and best estimated max, newest records first. The first date a record was reached counts. */
export function exerciseRecords(workouts: readonly WorkoutLike[]): ExerciseRecord[] {
  const byExercise = new Map<string, ExerciseRecord>();
  const ordered = [...workouts].sort((a, b) => a.date.localeCompare(b.date));
  for (const workout of ordered) {
    for (const entry of workout.exercises) {
      for (const set of entry.sets) {
        const max = Math.round(estimatedMax(set) * 10) / 10;
        const current = byExercise.get(entry.exerciseId);
        if (!current) {
          byExercise.set(entry.exerciseId, {
            exerciseId: entry.exerciseId,
            heaviest: { kg: set.kg, reps: set.reps, date: workout.date },
            bestMax: { value: max, kg: set.kg, reps: set.reps, date: workout.date },
            latest: workout.date,
          });
          continue;
        }
        if (set.kg > current.heaviest.kg || (set.kg === current.heaviest.kg && set.reps > current.heaviest.reps)) {
          current.heaviest = { kg: set.kg, reps: set.reps, date: workout.date };
        }
        if (max > current.bestMax.value) current.bestMax = { value: max, kg: set.kg, reps: set.reps, date: workout.date };
        current.latest = current.heaviest.date > current.bestMax.date ? current.heaviest.date : current.bestMax.date;
      }
    }
  }
  return [...byExercise.values()].sort((a, b) => b.latest.localeCompare(a.latest));
}

const volumeBetween = (workouts: readonly WorkoutLike[], from: string, to: string) =>
  Math.round(
    workouts
      .filter((w) => w.date >= from && w.date <= to)
      .reduce((sum, w) => sum + w.exercises.reduce((s, e) => s + e.sets.reduce((t, set) => t + set.kg * set.reps, 0), 0), 0),
  );

export interface WeekSoFar {
  monday: string;
  sessions: number;
  volume: number;
  /** Last week from Monday up to the same weekday, so a half week is compared with a half week. */
  lastVolume: number;
}

export function weekSoFar(workouts: readonly WorkoutLike[], today: string): WeekSoFar {
  const monday = addDays(today, -((dateFromKey(today).getDay() + 6) % 7));
  const sessions = workouts.filter((w) => w.date >= monday && w.date <= today && w.exercises.some((e) => e.sets.length > 0)).length;
  return {
    monday,
    sessions,
    volume: volumeBetween(workouts, monday, today),
    lastVolume: volumeBetween(workouts, addDays(monday, -7), addDays(today, -7)),
  };
}

/** Mean of the last 7 days' weigh-ins against the 7 days before; null when either week has none. */
export function weightChange(points: readonly Point[], today: string): { average: number; change: number } | null {
  const mean = (from: string, to: string) => {
    const values = points.filter((p) => p.date >= from && p.date <= to).map((p) => p.value);
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  };
  const now = mean(addDays(today, -6), today);
  const before = mean(addDays(today, -13), addDays(today, -7));
  if (now === null || before === null) return null;
  return { average: Math.round(now * 10) / 10, change: Math.round((now - before) * 10) / 10 };
}

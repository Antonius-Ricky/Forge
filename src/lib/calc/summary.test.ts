import { describe, expect, it } from 'vitest';
import { durationMinutes, summarize } from './summary';

const bench = (date: string, sets: [number, number][]) => ({
  date,
  exercises: [{ exerciseId: 'bench', name: 'Bench press', sets: sets.map(([kg, reps]) => ({ kg, reps })) }],
});

describe('summarize', () => {
  const workouts = [
    bench('2026-12-01', [[60, 8], [60, 8]]),
    { ...bench('2026-12-08', [[62.5, 8], [62.5, 7]]), exercises: [...bench('', [[62.5, 8], [62.5, 7]]).exercises, { exerciseId: 'curl', name: 'Curl', sets: [{ kg: 12, reps: 10 }] }] },
  ];

  it('adds up sets and volume and compares each lift with the last session', () => {
    const summary = summarize(workouts, '2026-12-08', { startedAt: 0, finishedAt: 47 * 60_000 })!;
    expect(summary.minutes).toBe(47);
    expect(summary.sets).toBe(3);
    expect(summary.volume).toBe(62.5 * 8 + 62.5 * 7 + 120);
    const [b, c] = summary.exercises;
    expect(b.top).toEqual({ kg: 62.5, reps: 8 });
    expect(b.last).toEqual({ date: '2026-12-01', volume: 960, top: { kg: 60, reps: 8 } });
    expect(b.record).toBe('kg');
    // First time ever: nothing to compare with, so no record.
    expect(c.last).toBeNull();
    expect(c.record).toBeNull();
    expect(summary.records).toBe(1);
  });

  it('spots an estimated-max record at the same weight, and nothing for a missing day', () => {
    const more = [bench('2026-12-01', [[60, 8]]), bench('2026-12-03', [[60, 10]])];
    expect(summarize(more, '2026-12-03')!.exercises[0].record).toBe('estimatedMax');
    expect(summarize(more, '2026-12-03')!.minutes).toBeNull();
    expect(summarize(more, '2026-12-04')).toBeNull();
  });
});

it('only reports believable durations', () => {
  expect(durationMinutes(null, 5)).toBeNull();
  expect(durationMinutes(10 * 60_000, 0)).toBeNull();
  expect(durationMinutes(0, 25 * 3_600_000)).toBeNull();
  expect(durationMinutes(0, 90 * 60_000)).toBe(90);
});

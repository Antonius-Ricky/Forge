import { describe, expect, it } from 'vitest';
import {
  monthWeeks,
  weekSoFar,
  weightChange,
  niceTicks,
  proteinStreak,
  rollingAverage,
  sessionBests,
  trainingStreak,
  exerciseRecords,
  weeklyVolume,
} from './progress';

describe('rollingAverage', () => {
  it('averages the 7 calendar days ending on each date, skipping missing days', () => {
    const points = [
      { date: '2026-12-01', value: 80 },
      { date: '2026-12-03', value: 81 },
      { date: '2026-12-07', value: 82 },
      { date: '2026-12-08', value: 79 },
    ];
    expect(rollingAverage(points)).toEqual([
      { date: '2026-12-01', value: 80 },
      { date: '2026-12-03', value: 80.5 },
      { date: '2026-12-07', value: 81 },
      // 1 December has left the window.
      { date: '2026-12-08', value: 80.7 },
    ]);
  });
});

describe('trainingStreak', () => {
  const today = '2026-12-12';

  it('lets a planned rest day through but not two missed days', () => {
    const dates = ['2026-12-06', '2026-12-08', '2026-12-09', '2026-12-10'];
    // 7 December is the allowed gap; 11 December (yesterday) is too.
    expect(trainingStreak(dates, today, 1)).toEqual({ days: 6, workouts: 4 });
    expect(trainingStreak(dates, today, 0)).toEqual({ days: 0, workouts: 0 });
  });

  it('counts today once trained, and does not break on an untrained today', () => {
    expect(trainingStreak(['2026-12-11', '2026-12-12'], today, 1)).toEqual({ days: 2, workouts: 2 });
    expect(trainingStreak(['2026-12-11'], today, 1)).toEqual({ days: 1, workouts: 1 });
  });

  it('is zero once the gap is too long', () => {
    expect(trainingStreak(['2026-12-09'], today, 1)).toEqual({ days: 0, workouts: 0 });
    expect(trainingStreak([], today, 1)).toEqual({ days: 0, workouts: 0 });
  });
});

describe('proteinStreak', () => {
  it('counts days that reached their own target, with today pending', () => {
    const days = [
      { date: '2026-12-09', eaten: 150, target: 140 },
      { date: '2026-12-10', eaten: 140, target: 140 },
      { date: '2026-12-11', eaten: 141, target: 140 },
      { date: '2026-12-12', eaten: 20, target: 140 },
    ];
    expect(proteinStreak(days, '2026-12-12')).toBe(3);
    expect(proteinStreak([...days.slice(0, 3), { date: '2026-12-12', eaten: 145, target: 140 }], '2026-12-12')).toBe(4);
  });

  it('breaks on a day with no target or a missing day', () => {
    expect(proteinStreak([{ date: '2026-12-11', eaten: 150, target: null }], '2026-12-12')).toBe(0);
    expect(proteinStreak([{ date: '2026-12-10', eaten: 150, target: 140 }], '2026-12-12')).toBe(0);
  });
});

describe('sessionBests', () => {
  it('takes the set with the best estimated max from each session', () => {
    const workouts = [
      { date: '2026-12-08', exercises: [{ exerciseId: 'bench', sets: [{ kg: 60, reps: 10 }, { kg: 70, reps: 3 }] }] },
      { date: '2026-12-01', exercises: [{ exerciseId: 'bench', sets: [{ kg: 60, reps: 8 }] }] },
      { date: '2026-12-04', exercises: [{ exerciseId: 'squat', sets: [{ kg: 100, reps: 5 }] }] },
    ];
    expect(sessionBests(workouts, 'bench')).toEqual([
      { date: '2026-12-01', estimatedMax: 76, kg: 60, reps: 8 },
      { date: '2026-12-08', estimatedMax: 80, kg: 60, reps: 10 },
    ]);
  });
});

describe('niceTicks', () => {
  it('gives round steps that cover the range', () => {
    expect(niceTicks(78.4, 82.1)).toEqual([78, 80, 82, 84]);
    expect(niceTicks(0, 100)).toEqual([0, 50, 100]);
    const flat = niceTicks(80, 80);
    expect(flat[0]).toBeLessThan(80);
    expect(flat.at(-1)).toBeGreaterThan(80);
  });
});

describe('monthWeeks', () => {
  it('starts weeks on Monday and pads with empty cells', () => {
    // 1 December 2026 is a Tuesday.
    const weeks = monthWeeks(2026, 11);
    expect(weeks[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });
});

describe('weeklyVolume', () => {
  it('adds kg × reps per Monday-first week, keeping empty weeks', () => {
    const workouts = [
      // Week of 30 November.
      { date: '2026-11-30', exercises: [{ exerciseId: 'a', sets: [{ kg: 60, reps: 10 }, { kg: 60, reps: 8 }] }] },
      // Week of 7 December: Monday and Sunday belong together.
      { date: '2026-12-07', exercises: [{ exerciseId: 'a', sets: [{ kg: 50, reps: 10 }] }] },
      { date: '2026-12-13', exercises: [{ exerciseId: 'b', sets: [{ kg: 100, reps: 5 }] }] },
    ];
    expect(weeklyVolume(workouts, '2026-12-12', 4)).toEqual([
      { date: '2026-11-16', value: 0 },
      { date: '2026-11-23', value: 0 },
      { date: '2026-11-30', value: 1080 },
      { date: '2026-12-07', value: 1000 },
    ]);
  });
});

describe('exerciseRecords', () => {
  it('keeps the first date each record was reached, newest records first', () => {
    const workouts = [
      { date: '2026-12-10', exercises: [{ exerciseId: 'bench', sets: [{ kg: 80, reps: 5 }] }] },
      { date: '2026-12-01', exercises: [{ exerciseId: 'bench', sets: [{ kg: 80, reps: 5 }, { kg: 70, reps: 10 }] }, { exerciseId: 'curl', sets: [{ kg: 14, reps: 10 }] }] },
      { date: '2026-12-08', exercises: [{ exerciseId: 'curl', sets: [{ kg: 16, reps: 8 }] }] },
    ];
    const [curl, bench] = exerciseRecords(workouts);
    expect(curl).toMatchObject({ exerciseId: 'curl', heaviest: { kg: 16, date: '2026-12-08' }, latest: '2026-12-08' });
    // 80 × 5 and 70 × 10 both estimate 93.3 kg; a tie does not replace the record.
    expect(bench).toMatchObject({ exerciseId: 'bench', heaviest: { kg: 80, reps: 5, date: '2026-12-01' }, latest: '2026-12-01' });
    expect(bench.bestMax.value).toBe(93.3);
  });
});

describe('weekSoFar', () => {
  it('compares this week so far with last week up to the same weekday', () => {
    const w = (date: string, kg: number) => ({ date, exercises: [{ exerciseId: 'a', sets: [{ kg, reps: 10 }] }] });
    // 2026-12-10 is a Thursday.
    const result = weekSoFar([w('2026-12-07', 100), w('2026-12-09', 50), w('2026-11-30', 80), w('2026-12-04', 999)], '2026-12-10');
    expect(result).toEqual({ monday: '2026-12-07', sessions: 2, volume: 1500, lastVolume: 800 });
  });
});

describe('weightChange', () => {
  it('compares the mean of the last 7 days with the 7 before', () => {
    const points = [
      { date: '2026-11-28', value: 82 },
      { date: '2026-12-01', value: 81.6 },
      { date: '2026-12-05', value: 81.4 },
      { date: '2026-12-09', value: 81 },
    ];
    expect(weightChange(points, '2026-12-10')).toEqual({ average: 81.2, change: -0.6 });
    expect(weightChange(points.slice(2), '2026-12-10')).toBeNull();
  });
});

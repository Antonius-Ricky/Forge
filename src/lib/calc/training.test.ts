import { describe, expect, it } from 'vitest';
import {
  bestsFor,
  dayTypeOn,
  daysBetween,
  estimatedMax,
  formatSets,
  lastSession,
  nextStep,
  recordFor,
  type Split,
} from './training';

const split: Split = { order: ['push', 'pull', 'legs', 'rest'], anchorDate: '2026-12-12', anchorIndex: 0 };

describe('split rotation', () => {
  it('counts whole days across months and daylight-saving changes', () => {
    expect(daysBetween('2026-12-12', '2027-01-02')).toBe(21);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(daysBetween('2026-12-12', '2026-12-10')).toBe(-2);
  });

  it('repeats push, pull, legs, rest by calendar day, before and after the anchor', () => {
    expect(['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'].map((d) => dayTypeOn(split, d))).toEqual([
      'push',
      'pull',
      'legs',
      'rest',
      'push',
    ]);
    expect(dayTypeOn(split, '2026-12-11')).toBe('rest');
    expect(dayTypeOn({ ...split, anchorIndex: 2 }, '2026-12-12')).toBe('legs');
  });
});

const history = [
  { date: '2026-12-01', exercises: [{ exerciseId: 'bench', sets: [{ kg: 60, reps: 8 }] }] },
  { date: '2026-12-05', exercises: [{ exerciseId: 'bench', sets: [{ kg: 60, reps: 10 }, { kg: 60, reps: 9 }] }] },
  { date: '2026-12-09', exercises: [{ exerciseId: 'squat', sets: [{ kg: 100, reps: 5 }] }] },
  { date: '2026-12-12', exercises: [{ exerciseId: 'bench', sets: [{ kg: 62.5, reps: 6 }] }] },
];

describe('lastSession', () => {
  it('finds the latest earlier workout with sets for that exercise', () => {
    expect(lastSession(history, 'bench', '2026-12-12')?.date).toBe('2026-12-05');
    expect(lastSession(history, 'bench', '2026-12-13')?.date).toBe('2026-12-12');
    expect(lastSession(history, 'deadlift', '2026-12-12')).toBeNull();
  });
});

describe('nextStep', () => {
  it('adds a step when every working set hit the top of the range', () => {
    expect(nextStep([{ kg: 60, reps: 10 }, { kg: 60, reps: 10 }], 10, 2.5)).toEqual({ kg: 62.5, increase: true });
  });

  it('stays when any working set fell short, ignoring lighter warm-up sets', () => {
    expect(nextStep([{ kg: 60, reps: 10 }, { kg: 60, reps: 9 }], 10, 2.5)).toEqual({ kg: 60, increase: false });
    expect(nextStep([{ kg: 40, reps: 5 }, { kg: 60, reps: 10 }], 10, 2.5)).toEqual({ kg: 62.5, increase: true });
  });

  it('has no hint without sets', () => {
    expect(nextStep([], 10, 2.5)).toBeNull();
  });
});

describe('records', () => {
  it('estimates a one-rep max', () => {
    expect(estimatedMax({ kg: 60, reps: 10 })).toBe(80);
  });

  it('spots a heavier weight or a better estimated max, but not the first set ever', () => {
    const bests = bestsFor(history, 'bench');
    expect(bests).toEqual({ kg: 62.5, estimatedMax: 80 });
    expect(recordFor({ kg: 65, reps: 3 }, bests)).toBe('kg');
    expect(recordFor({ kg: 60, reps: 11 }, bests)).toBe('estimatedMax');
    expect(recordFor({ kg: 60, reps: 10 }, bests)).toBeNull();
    expect(recordFor({ kg: 100, reps: 1 }, bestsFor(history, 'deadlift'))).toBeNull();
  });
});

describe('formatSets', () => {
  it('groups reps when the weight is the same', () => {
    expect(formatSets([{ kg: 60, reps: 10 }, { kg: 60, reps: 9 }])).toBe('60 kg × 10, 9');
    expect(formatSets([{ kg: 60, reps: 10 }, { kg: 62.5, reps: 8 }])).toBe('60 × 10, 62.5 × 8');
  });
});

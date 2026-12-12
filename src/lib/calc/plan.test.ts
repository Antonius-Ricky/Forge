import { describe, expect, it } from 'vitest';
import { formatTarget, longestWeekRest, routineOn, weekdayIndex, type Plan } from './plan';

const plan: Plan = {
  routines: [
    { id: 'upper', name: 'Upper', items: [{ exerciseId: 'ex-bench-press', sets: 4, reps: 8 }] },
    { id: 'pull', name: 'Pull', items: [] },
  ],
  week: ['upper', null, null, null, 'pull', null, null],
  today: null,
};

describe('weekly plan', () => {
  it('counts weekdays from Monday', () => {
    // 14 December 2026 is a Monday, 13 December a Sunday.
    expect(weekdayIndex('2026-12-14')).toBe(0);
    expect(weekdayIndex('2026-12-13')).toBe(6);
  });

  it('picks the routine for the weekday, and rest on empty days', () => {
    expect(routineOn(plan, '2026-12-14')?.name).toBe('Upper');
    expect(routineOn(plan, '2026-12-18')?.name).toBe('Pull');
    expect(routineOn(plan, '2026-12-15')).toBeNull();
  });

  it('lets today be swapped, including to rest, without touching other days', () => {
    const swapped = { ...plan, today: { date: '2026-12-15', swapped: true, routineId: 'pull', extras: [] } };
    expect(routineOn(swapped, '2026-12-15')?.name).toBe('Pull');
    expect(routineOn(swapped, '2026-12-22')).toBeNull();
    const rest = { ...plan, today: { date: '2026-12-14', swapped: true, routineId: null, extras: [] } };
    expect(routineOn(rest, '2026-12-14')).toBeNull();
    const extrasOnly = { ...plan, today: { date: '2026-12-14', swapped: false, routineId: null, extras: ['x'] } };
    expect(routineOn(extrasOnly, '2026-12-14')?.name).toBe('Upper');
  });

  it('finds the longest rest, counting the weekend into Monday', () => {
    expect(longestWeekRest(['a', 'b', 'c', null, 'd', null, null])).toBe(2);
    expect(longestWeekRest(plan.week)).toBe(3);
    expect(longestWeekRest([null, null, null, null, null, null, null])).toBe(7);
  });

  it('writes targets as sets × reps', () => {
    expect(formatTarget({ sets: 4, reps: 8 })).toBe('4 × 8');
  });
});

import { describe, expect, it } from 'vitest';
import { LIBRARY, lastTrained, libraryEntry, musclesOf, recovery, restDaysFor, setsPerMuscle, suggestions } from './muscles';

const exercises = [
  { id: 'ex-bench-press', libraryId: 'Barbell_Bench_Press_-_Medium_Grip', name: 'Bench press' },
  { id: 'ex-leg-curl', libraryId: 'Lying_Leg_Curls', name: 'Leg curl' },
  { id: 'ex-own', libraryId: null, name: 'My odd move' },
];
const set = { kg: 60, reps: 8 };

describe('exercise library', () => {
  it('has instructions, muscles and two photos for every exercise', () => {
    expect(LIBRARY.length).toBe(40);
    for (const entry of LIBRARY) {
      expect(entry.instructions.length).toBeGreaterThan(0);
      expect(musclesOf(entry).primary.length).toBeGreaterThan(0);
      expect(entry.images).toBe(2);
    }
  });

  it('maps library muscle names onto display groups', () => {
    expect(musclesOf(libraryEntry('Barbell_Bench_Press_-_Medium_Grip'))).toEqual({ primary: ['chest'], secondary: ['shoulders', 'triceps'] });
    expect(musclesOf(libraryEntry('Seated_Cable_Rows'))).toEqual({ primary: ['upperBack'], secondary: ['biceps', 'lats', 'shoulders'] });
    expect(musclesOf(libraryEntry('nope'))).toEqual({ primary: [], secondary: [] });
  });
});

describe('setsPerMuscle', () => {
  it('counts main muscles fully and helpers by half, inside the dates only', () => {
    const workouts = [
      { date: '2026-12-08', exercises: [{ exerciseId: 'ex-bench-press', sets: [set, set, set, set] }, { exerciseId: 'ex-own', sets: [set] }] },
      { date: '2026-12-01', exercises: [{ exerciseId: 'ex-bench-press', sets: [set] }] },
    ];
    const totals = setsPerMuscle(workouts, exercises, '2026-12-07', '2026-12-13');
    expect(totals.chest).toBe(4);
    expect(totals.triceps).toBe(2);
    expect(totals.quads).toBe(0);
  });
});

describe('suggestions', () => {
  it('lists major muscles left alone for a week, longest first, preferring your own exercise', () => {
    const workouts = [
      { date: '2026-12-01', exercises: [{ exerciseId: 'ex-leg-curl', sets: [set] }] },
      { date: '2026-12-10', exercises: [{ exerciseId: 'ex-bench-press', sets: [set] }] },
    ];
    const list = suggestions(workouts, exercises, '2026-12-12', 7, 20);
    expect(list.some((s) => s.muscle === 'chest')).toBe(false);
    const hamstrings = list.find((s) => s.muscle === 'hamstrings')!;
    expect(hamstrings).toMatchObject({ daysSince: 11, exerciseId: 'ex-leg-curl', name: 'Leg curl' });
    const quads = list.find((s) => s.muscle === 'quads')!;
    expect(quads).toMatchObject({ daysSince: null, exerciseId: null });
    expect(libraryEntry(quads.libraryId)).not.toBeNull();
    // Never-trained muscles come before ones trained 11 days ago.
    expect(list.indexOf(hamstrings)).toBeGreaterThan(list.indexOf(quads));
  });
});

describe('lastTrained', () => {
  it('counts main targets only, unless helpers are asked for', () => {
    const workouts = [{ date: '2026-12-08', exercises: [{ exerciseId: 'ex-bench-press', sets: [set] }] }];
    expect(lastTrained(workouts, exercises)).toEqual({ chest: '2026-12-08' });
    expect(lastTrained(workouts, exercises, true)).toEqual({ chest: '2026-12-08', shoulders: '2026-12-08', triceps: '2026-12-08' });
  });
});

describe('body map drawing', () => {
  it('has a shape for every muscle group, and names no unknown muscle', async () => {
    const { MUSCLES } = await import('./muscles');
    const body = (await import('../seed/bodyMap.json')).default;
    const named = new Set([...body.front, ...body.back].map((shape) => shape.muscle).filter(Boolean));
    const keys = MUSCLES.map((m) => m.key as string);
    expect([...named].filter((m) => !keys.includes(m as string))).toEqual([]);
    expect(keys.filter((m) => !named.has(m))).toEqual([]);
  });
});

describe('recovery', () => {
  const day = (date: string, exerciseId: string, count: number) => ({
    date,
    exercises: [{ exerciseId, sets: Array.from({ length: count }, () => set) }],
  });

  it('needs about 3 days after 6+ sets, 2 after 3 to 5, 1 after less', () => {
    expect([restDaysFor(8), restDaysFor(6), restDaysFor(4), restDaysFor(1.5)]).toEqual([3, 3, 2, 1]);
  });

  it('marks muscles tired, recovering or ready from recent sessions', () => {
    // Bench: chest main, shoulders and triceps helpers at half a set each.
    const today = '2026-12-10';
    const result = recovery([day('2026-12-09', 'ex-bench-press', 6), day('2026-12-08', 'ex-leg-curl', 4)], exercises, today);
    expect(result.chest).toEqual({ status: 'tired', readyOn: '2026-12-12', last: '2026-12-09' });
    expect(result.triceps).toEqual({ status: 'recovering', readyOn: '2026-12-11', last: '2026-12-09' });
    expect(result.hamstrings).toEqual({ status: 'ready', readyOn: null, last: '2026-12-08' });
    expect(result.quads).toEqual({ status: 'ready', readyOn: null, last: null });
  });

  it('keeps the latest ready date when sessions overlap, and ignores future dates', () => {
    const result = recovery(
      [day('2026-12-07', 'ex-bench-press', 8), day('2026-12-09', 'ex-bench-press', 2), day('2026-12-12', 'ex-bench-press', 9)],
      exercises,
      '2026-12-09',
    );
    expect(result.chest).toMatchObject({ status: 'recovering', readyOn: '2026-12-10', last: '2026-12-09' });
  });
});

import { describe, expect, it } from 'vitest';
import { countBackup, parseBackup, type Backup } from './backup';

const PHOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';

const valid: Backup = {
  app: 'forge',
  version: 1,
  exportedAt: '2026-12-12T10:00:00.000Z',
  profile: { proteinFactor: 1.6, weightKg: 80, restSeconds: 120, waterGoal: 8, calorieGoal: 2400 },
  split: {
    order: ['push', 'pull', 'legs', 'rest'],
    anchorDate: '2026-12-12',
    anchorIndex: 0,
    routines: { push: ['ex-bench-press'], pull: [], legs: [] },
  },
  foods: [{ id: 'seed-egg-whole', name: 'Egg, whole', proteinPer100g: 12.6, kcalPer100g: 143, carbsPer100g: 0.7, fatPer100g: 9.5, sodiumPer100g: 142, favorite: true, lastUsed: 1797070000000, barcode: null }],
  meals: [{ id: 'm1', name: 'Breakfast', items: [{ foodId: 'seed-egg-whole', name: 'Egg, whole', proteinPer100g: 12.6, kcalPer100g: 143, carbsPer100g: 0.7, fatPer100g: 9.5, sodiumPer100g: 142, grams: 100 }] }],
  days: [
    {
      date: '2026-12-12',
      entries: [{ id: 'e-1', foodId: 'seed-egg-whole', name: 'Egg, whole', proteinPer100g: 12.6, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null, grams: 100, at: 1 }],
      proteinTarget: 128,
      bodyWeightKg: 80,
      water: 3,
      creatine: true,
      measurements: { waist: 82.5, arm: 38 },
    },
  ],
  plan: {
    routines: [{ id: 'r-upper', name: 'Upper body', items: [{ exerciseId: 'ex-bench-press', sets: 4, reps: 8 }] }],
    week: ['r-upper', null, null, null, null, null, null],
    today: null,
  },
  exercises: [{ id: 'ex-bench-press', name: 'Bench press', repMin: 6, repMax: 10, stepKg: 2.5, libraryId: 'Barbell_Bench_Press_-_Medium_Grip' }],
  workouts: [
    {
      date: '2026-12-12',
      dayType: null,
      routineId: 'r-upper',
      routineName: 'Upper body',
      startedAt: 1797070000000,
      finishedAt: 1797073000000,
      exercises: [{ exerciseId: 'ex-bench-press', name: 'Bench press', order: 0, sets: [{ kg: 60, reps: 10 }] }],
    },
  ],
  stock: [
    {
      id: 'st-1',
      name: 'Chicken rice prep',
      kind: 'prep',
      place: 'freezer',
      amount: 4,
      unit: 'portions',
      storedOn: '2026-12-10',
      useBy: '2027-03-10',
      foodId: 'seed-egg-whole',
      gramsEach: 350,
      photo: PHOTO,
    },
  ],
};

const edit = (change: (copy: any) => void) => {
  const copy = structuredClone(valid);
  change(copy);
  return JSON.stringify(copy);
};

const errorOf = (json: string) => {
  const result = parseBackup(json);
  return 'error' in result ? result.error : '';
};

describe('parseBackup', () => {
  it('accepts a valid backup and counts it', () => {
    const result = parseBackup(JSON.stringify(valid));
    expect(result).toEqual({ backup: valid });
    if ('backup' in result) {
      expect(countBackup(result.backup)).toEqual({ foods: 1, meals: 1, days: 1, exercises: 1, workouts: 1, stock: 1, settings: true });
    }
  });

  it('drops fields Forge does not know', () => {
    const result = parseBackup(edit((b) => {
      b.foods[0].isAdmin = true;
      b.extra = 'x';
    }));
    expect('backup' in result && result.backup.foods[0]).toEqual(valid.foods[0]);
    expect('backup' in result && 'extra' in result.backup).toBe(false);
  });

  it('keeps markup in names as plain text', () => {
    const result = parseBackup(edit((b) => (b.foods[0].name = '<img src=x onerror=alert(1)>')));
    expect('backup' in result && result.backup.foods[0].name).toBe('<img src=x onerror=alert(1)>');
  });

  it('rejects files that are not Forge backups', () => {
    expect(errorOf('not json')).toMatch(/not valid JSON/);
    expect(errorOf('[]')).toMatch(/not an object/);
    expect(errorOf(edit((b) => (b.app = 'other')))).toMatch(/not a Forge backup/);
    expect(errorOf(edit((b) => (b.version = 2)))).toMatch(/version 2/);
  });

  it('rejects out-of-range values, naming where and saying nothing was imported', () => {
    expect(errorOf(edit((b) => (b.days[0].entries[0].grams = 5000)))).toBe(
      '2026-12-12 entry 1 grams must be a number from 1 to 2000. Nothing was imported.',
    );
    expect(errorOf(edit((b) => (b.foods[0].proteinPer100g = -1)))).toMatch(/Food 1 protein per 100 g/);
    expect(errorOf(edit((b) => (b.workouts[0].exercises[0].sets[0].reps = 2.5)))).toMatch(/whole number/);
    expect(errorOf(edit((b) => (b.exercises[0].repMax = 4)))).toMatch(/highest reps/);
    expect(errorOf(edit((b) => (b.profile.proteinFactor = 3)))).toMatch(/Protein factor/);
  });

  it('rejects IDs that could form a path, bad dates, duplicates and over-long text', () => {
    expect(errorOf(edit((b) => (b.foods[0].id = '../other')))).toMatch(/invalid ID/);
    expect(errorOf(edit((b) => (b.days[0].entries[0].id = 'a.b')))).toMatch(/invalid ID/);
    expect(errorOf(edit((b) => (b.days[0].date = '2026-02-30')))).toMatch(/invalid date/);
    expect(errorOf(edit((b) => b.foods.push(structuredClone(b.foods[0]))))).toMatch(/twice/);
    expect(errorOf(edit((b) => (b.meals[0].name = 'x'.repeat(61))))).toMatch(/1 to 60 characters/);
    expect(errorOf(edit((b) => (b.split.anchorIndex = 4)))).toMatch(/Split position/);
  });

  it('fills water and creatine on days from older exports', () => {
    const result = parseBackup(edit((b) => {
      delete b.days[0].water;
      delete b.days[0].creatine;
    }));
    expect('backup' in result && result.backup.days[0]).toMatchObject({ water: 0, creatine: false });
  });

  it('reads foods from older files without a barcode, and rejects a barcode that is not digits', () => {
    const old = parseBackup(edit((b) => delete b.foods[0].barcode));
    expect('backup' in old && old.backup.foods[0].barcode).toBeNull();
    const scanned = parseBackup(edit((b) => (b.foods[0].barcode = '5000112637922')));
    expect('backup' in scanned && scanned.backup.foods[0].barcode).toBe('5000112637922');
    expect(errorOf(edit((b) => (b.foods[0].barcode = '50001/x')))).toMatch(/Food 1 has an invalid barcode/);
  });

  it('reads files from before the weekly plan', () => {
    const old = parseBackup(edit((b) => {
      delete b.plan;
      delete b.exercises[0].libraryId;
      b.workouts[0].dayType = 'push';
      delete b.workouts[0].routineId;
      delete b.workouts[0].routineName;
    }));
    if (!('backup' in old)) throw new Error(old.error);
    expect(old.backup.plan).toBeNull();
    expect(old.backup.exercises[0].libraryId).toBeNull();
    expect(old.backup.workouts[0]).toMatchObject({ dayType: 'push', routineId: null, routineName: null });
  });

  it('rejects a plan whose week names a missing routine, or has the wrong number of days', () => {
    expect(errorOf(edit((b) => (b.plan.week[2] = 'r-ghost')))).toMatch(/Week day 3 names a routine that is not in the file/);
    expect(errorOf(edit((b) => b.plan.week.pop()))).toMatch(/Week must have 7 days/);
    expect(errorOf(edit((b) => (b.plan.routines[0].items[0].sets = 0)))).toMatch(/Routine 1 exercise 1 sets/);
  });

  it('reads days without measurements, drops unknown ones and rejects odd sizes', () => {
    const old = parseBackup(edit((b) => delete b.days[0].measurements));
    expect('backup' in old && old.backup.days[0].measurements).toEqual({});
    const extra = parseBackup(edit((b) => (b.days[0].measurements.tail = 5)));
    expect('backup' in extra && extra.backup.days[0].measurements).toEqual({ waist: 82.5, arm: 38 });
    expect(errorOf(edit((b) => (b.days[0].measurements.waist = 900)))).toBe(
      '2026-12-12 measurements waist must be a number from 10 to 300. Nothing was imported.',
    );
    expect(errorOf(edit((b) => (b.days[0].measurements = 'big')))).toMatch(/measurements is not an object/);
  });

  it('reads files from before calories and workout times, and checks the new values', () => {
    const old = parseBackup(edit((b) => {
      delete b.profile.calorieGoal;
      delete b.foods[0].kcalPer100g;
      delete b.foods[0].carbsPer100g;
      delete b.foods[0].fatPer100g;
      delete b.meals[0].items[0].kcalPer100g;
      delete b.workouts[0].startedAt;
      delete b.workouts[0].finishedAt;
    }));
    if (!('backup' in old)) throw new Error(old.error);
    expect(old.backup.profile?.calorieGoal).toBeNull();
    expect(old.backup.foods[0]).toMatchObject({ kcalPer100g: null, carbsPer100g: null, fatPer100g: null });
    expect(old.backup.meals[0].items[0].kcalPer100g).toBeNull();
    expect(old.backup.workouts[0]).toMatchObject({ startedAt: null, finishedAt: null });
    expect(errorOf(edit((b) => (b.foods[0].kcalPer100g = 1200)))).toMatch(/Food 1 calories per 100 g must be a number from 0 to 900/);
    expect(errorOf(edit((b) => (b.days[0].entries[0].fatPer100g = 'lots')))).toMatch(/entry 1 fat per 100 g/);
    expect(errorOf(edit((b) => (b.profile.calorieGoal = 100)))).toMatch(/Calorie goal/);
    expect(errorOf(edit((b) => (b.foods[0].sodiumPer100g = 50_000)))).toMatch(/Food 1 sodium per 100 g must be a number from 0 to 40000/);
    const noSodium = parseBackup(edit((b) => delete b.foods[0].sodiumPer100g));
    expect('backup' in noSodium && noSodium.backup.foods[0].sodiumPer100g).toBeNull();
    expect(errorOf(edit((b) => (b.workouts[0].finishedAt = -5)))).toMatch(/finish time/);
  });

  it('reads stock with its photo, files from before stock, and rejects photos and places it did not make', () => {
    const old = parseBackup(edit((b) => delete b.stock));
    expect('backup' in old && old.backup.stock).toEqual([]);
    const noPhoto = parseBackup(edit((b) => delete b.stock[0].photo));
    expect('backup' in noPhoto && noPhoto.backup.stock[0].photo).toBeNull();
    expect(errorOf(edit((b) => (b.stock[0].photo = 'data:image/svg+xml;base64,PHN2Zz4=')))).toMatch(/Stock item 1 photo is not a Forge photo/);
    expect(errorOf(edit((b) => (b.stock[0].photo = 'javascript:alert(1)')))).toMatch(/not a Forge photo/);
    expect(errorOf(edit((b) => (b.stock[0].place = 'garage')))).toMatch(/unknown place/);
    expect(errorOf(edit((b) => (b.stock[0].amount = -1)))).toMatch(/Stock item 1 amount/);
    expect(errorOf(edit((b) => (b.stock[0].useBy = '2027-02-30')))).toMatch(/invalid date/);
  });
});

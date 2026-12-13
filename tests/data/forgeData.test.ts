import { deleteDoc, doc, setDoc, terminate } from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getServices } from '../../src/lib/data/firebase';
import { ForgeData, type ForgeState } from '../../src/lib/data/forgeData';
import { signInAsLocalOwner } from '../../src/lib/data/localOwner';
import { parseBackup } from '../../src/lib/backup/backup';
import { STARTER_FOODS } from '../../src/lib/seed/foods';
import { routineOn } from '../../src/lib/calc/plan';
import { HEVY_PLAN, SEED_EXERCISES } from '../../src/lib/seed/training';

const noMacros = { kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null };

let data: ForgeData;
let state: ForgeState;

async function until(check: (state: ForgeState) => boolean): Promise<void> {
  const deadline = Date.now() + 5000;
  while (!check(state)) {
    if (Date.now() > deadline) throw new Error('Timed out waiting for the emulator');
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

const find = (name: string) => state.foods.find((food) => food.name === name)!;

beforeAll(async () => {
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/demo-forge/databases/(default)/documents', {
    method: 'DELETE',
  });
  await signInAsLocalOwner();
  data = new ForgeData(getServices().auth.currentUser!.uid, (next) => (state = next));
  state = data.state;
  await until((s) => s.ready);
});

afterAll(async () => {
  data.dispose();
  await terminate(getServices().db);
});

describe('ForgeData on the emulator', () => {
  it('seeds default settings and the starter foods on first sign-in', async () => {
    await until((s) => s.foods.length === STARTER_FOODS.length);
    expect(state.profile).toEqual({ proteinFactor: 1.6, weightKg: null, restSeconds: 120, waterGoal: 8, calorieGoal: null });
    expect(find('Rice, white, cooked')).toMatchObject({ kcalPer100g: 130, carbsPer100g: 28, fatPer100g: 0.3, sodiumPer100g: 1 });
    expect(state.target).toBeNull();
    expect(state.error).toBe('');
  });

  it('sets the target from body weight and the factor', async () => {
    data.setWeight(80);
    await until((s) => s.target === 128 && s.day.bodyWeightKg === 80);
    data.setFactor(2);
    await until((s) => s.target === 160);
  });

  it('logs, edits and removes food, and marks it as recently used', async () => {
    data.logFood(find('Chicken breast, cooked'), 150);
    await until((s) => s.day.entries.length === 1);
    expect(state.eaten).toBeCloseTo(46.5);
    expect(state.remaining).toBeCloseTo(113.5);
    await until(() => find('Chicken breast, cooked').lastUsed !== null);

    const [entry] = state.day.entries;
    data.updateEntry(entry.id, 200);
    await until((s) => s.day.entries[0]?.grams === 200);
    expect(state.eaten).toBeCloseTo(62);

    data.removeEntry(entry.id);
    await until((s) => s.day.entries.length === 0 && s.eaten === 0);
  });

  it('adds up calories, carbs and fat, copies them into entries and meals, and saves a calorie goal', async () => {
    data.logFood(find('Rice, white, cooked'), 200);
    const own = data.saveFood({ name: 'Label-less snack', ...noMacros, proteinPer100g: 5 });
    await until((s) => s.foods.some((f) => f.id === own));
    data.logFood(state.foods.find((f) => f.id === own)!, 100);
    await until((s) => s.day.entries.length === 2);
    expect(state.totals).toMatchObject({ kcal: 260, missing: 1 });
    expect(state.totals.carbs).toBeCloseTo(56);
    expect(state.day.entries[0]).toMatchObject({ kcalPer100g: 130, carbsPer100g: 28, fatPer100g: 0.3, sodiumPer100g: 1 });
    expect(state.totals).toMatchObject({ sodium: 2, missingSodium: 1 });

    const mealId = data.saveMealFromToday('Rice and snack');
    await until((s) => s.meals.some((m) => m.id === mealId));
    expect(state.meals.find((m) => m.id === mealId)!.items[0]).toMatchObject({ kcalPer100g: 130 });
    data.deleteMeal(mealId);
    data.deleteFood(own);
    for (const entry of state.day.entries) data.removeEntry(entry.id);
    await until((s) => s.day.entries.length === 0 && !s.meals.some((m) => m.id === mealId));

    data.setCalorieGoal(2400);
    await until((s) => s.profile?.calorieGoal === 2400);
    data.setCalorieGoal(null);
    await until((s) => s.profile?.calorieGoal === null);
  });

  it('adds, edits, favorites and deletes your own food without changing logged entries', async () => {
    const id = data.saveFood({ name: 'Kenkey', proteinPer100g: 3, ...noMacros });
    await until((s) => s.foods.some((food) => food.id === id));
    data.logFood(find('Kenkey'), 300);
    await until((s) => s.day.entries.length === 1);

    data.saveFood({ name: 'Kenkey ball', proteinPer100g: 4, ...noMacros }, id);
    data.toggleFavorite(find('Kenkey'));
    await until((s) => s.foods.some((food) => food.name === 'Kenkey ball' && food.favorite));
    expect(state.day.entries[0]).toMatchObject({ name: 'Kenkey', proteinPer100g: 3, grams: 300 });

    data.deleteFood(id);
    await until((s) => !s.foods.some((food) => food.id === id));
    expect(state.day.entries).toHaveLength(1);
  });

  it('seeds the weekly Hevy plan and every exercise it needs, linked to photos', async () => {
    await until((s) => s.plan !== null && s.exercises.length === SEED_EXERCISES.length);
    expect(state.plan!.routines.map((r) => r.name)).toEqual(['Upper body', 'Legs and back', 'Push', 'Pull']);
    expect(state.plan!.week).toEqual(['r-upper', 'r-legs-back', 'r-push', null, 'r-pull', null, null]);
    expect(state.exercises.every((e) => e.libraryId !== null)).toBe(true);
    expect(state.routine?.id ?? null).toBe(routineOn(HEVY_PLAN, state.today)?.id ?? null);
    expect(state.workout).toBeNull();
  });

  it('swaps today, adds an exercise for today only, and goes back to the plan', async () => {
    data.swapToday('r-pull');
    await until((s) => s.routine?.name === 'Pull');
    data.addExtraToday('ex-squat');
    await until((s) => s.extras.includes('ex-squat'));
    data.swapToday(null);
    await until((s) => s.routine === null && s.extras.includes('ex-squat'));
    data.removeExtraToday('ex-squat');
    await until((s) => s.extras.length === 0);
    data.unswapToday();
    await until((s) => (s.routine?.id ?? null) === (routineOn(HEVY_PLAN, s.today)?.id ?? null));
  });

  it('logs, edits and removes sets under the routine, and deletes an emptied workout', async () => {
    data.swapToday('r-upper');
    await until((s) => s.routine?.id === 'r-upper');
    const bench = state.exercises.find((e) => e.id === 'ex-bench-press')!;
    expect(data.addSet(bench, { kg: 60, reps: 10 })).toBeNull();
    data.addSet(bench, { kg: 60, reps: 8 });
    await until((s) => s.workout?.exercises[0]?.sets.length === 2);
    expect(state.workout).toMatchObject({ label: 'Upper body', routineId: 'r-upper', exercises: [{ exerciseId: 'ex-bench-press', name: 'Bench press' }] });

    expect(data.addSet(bench, { kg: 65, reps: 5 })).toBe('kg');
    await until((s) => s.workout?.exercises[0]?.sets.length === 3);

    data.updateSet('ex-bench-press', 1, { kg: 60, reps: 9 });
    await until((s) => s.workout?.exercises[0]?.sets[1]?.reps === 9);

    for (let i = 0; i < 3; i++) data.removeSet('ex-bench-press', 0);
    await until((s) => s.workout === null && !s.workouts.some((w) => w.date === s.today));
  });

  it('times a workout from the first set, finishes it, and reopens it when another set is logged', async () => {
    const bench = state.exercises.find((e) => e.id === 'ex-bench-press')!;
    const before = Date.now();
    data.addSet(bench, { kg: 60, reps: 10 });
    await until((s) => s.workout !== null);
    const startedAt = state.workout!.startedAt!;
    expect(startedAt).toBeGreaterThanOrEqual(before);
    data.addSet(bench, { kg: 60, reps: 9 });
    await until((s) => s.workout?.exercises[0]?.sets.length === 2);
    expect(state.workout!.startedAt).toBe(startedAt);

    data.finishWorkout();
    await until((s) => s.workout?.finishedAt !== null && !s.syncing);
    // Reload from the database to see what was stored.
    const { auth } = getServices();
    data.dispose();
    data = new ForgeData(auth.currentUser!.uid, (next) => (state = next));
    state = data.state;
    await until((s) => s.ready && s.workout?.finishedAt != null);
    expect(state.workout!.startedAt).toBe(startedAt);

    data.addSet(bench, { kg: 60, reps: 8 });
    await until((s) => s.workout?.finishedAt === null && !s.syncing);
    for (let i = 0; i < 3; i++) data.removeSet('ex-bench-press', 0);
    await until((s) => s.workout === null);
  });

  it('creates an exercise, edits routines and the week, and deletes a routine', async () => {
    const id = data.saveExercise({ name: 'Dips', repMin: 6, repMax: 12, stepKg: 2.5, libraryId: 'Dips_-_Triceps_Version' });
    const push = state.plan!.routines.find((r) => r.id === 'r-push')!;
    data.saveRoutine({ ...push, items: [...push.items, { exerciseId: id, sets: 3, reps: 10 }] });
    await until((s) => s.plan!.routines.find((r) => r.id === 'r-push')!.items.at(-1)?.exerciseId === id && s.exercises.some((e) => e.name === 'Dips'));

    data.setWeekday(3, 'r-push');
    await until((s) => s.plan!.week[3] === 'r-push');
    const extra = data.newRoutineId();
    data.saveRoutine({ id: extra, name: 'Arms', items: [] });
    data.setWeekday(5, extra);
    await until((s) => s.plan!.week[5] === extra);
    data.deleteRoutine(extra);
    await until((s) => !s.plan!.routines.some((r) => r.id === extra) && s.plan!.week[5] === null);

    data.setRestSeconds(90);
    await until((s) => s.profile?.restSeconds === 90);
  });

  it('saves a scanned food with its barcode, and keeps it when the food is edited', async () => {
    const id = data.saveFood({ name: 'Skyr', proteinPer100g: 11, ...noMacros }, undefined, '5000112637922');
    await until((s) => s.foods.some((f) => f.id === id && f.barcode === '5000112637922'));
    data.saveFood({ name: 'Skyr, plain', proteinPer100g: 11, ...noMacros }, id);
    await until((s) => s.foods.some((f) => f.id === id && f.name === 'Skyr, plain'));
    expect(state.foods.find((f) => f.id === id)?.barcode).toBe('5000112637922');
    expect(find('Egg, whole').barcode).toBeNull();
  });

  it('tracks water and creatine for today', async () => {
    data.setWater(3);
    data.setCreatine(true);
    await until((s) => s.day.water === 3 && s.day.creatine);
    data.setWater(-1);
    await until((s) => s.day.water === 0);
    data.setWaterGoal(10);
    await until((s) => s.profile?.waterGoal === 10);
  });

  it('saves today as a meal, logs it again and edits it', async () => {
    const before = state.day.entries.length;
    expect(before).toBeGreaterThan(0);
    const id = data.saveMealFromToday('Lunch');
    await until((s) => s.meals.some((m) => m.id === id && m.items.length === before));
    data.logMeal(state.meals.find((m) => m.id === id)!);
    await until((s) => s.day.entries.length === before * 2);
    data.removeMealItem(state.meals.find((m) => m.id === id)!, 0);
    await until((s) => s.meals.find((m) => m.id === id)?.items.length === before - 1);
  });

  it('saves measurements and loads past days for Progress', async () => {
    const none = { waist: null, chest: null, hips: null, arm: null, thigh: null, neck: null };
    data.setMeasurements({ ...none, waist: 82.5, arm: 38 });
    await until((s) => s.day.measurements.waist === 82.5);
    expect(state.history).toBeNull();
    data.watchHistory();
    await until((s) => s.history?.some((d) => d.date === s.today && d.measurements.arm === 38) ?? false);
    const today = state.history!.find((d) => d.date === state.today)!;
    expect(today).toMatchObject({ bodyWeightKg: 80, target: 160 });
    expect(today.eaten).toBeCloseTo(state.eaten);
    data.setMeasurements({ ...none, waist: 82 });
    await until((s) => s.day.measurements.waist === 82 && s.day.measurements.arm === undefined);
  });

  it('exports a backup that passes the import checks, and restores from it without deleting', async () => {
    await until((s) => !s.syncing);
    const exported = await data.exportBackup();
    const parsed = parseBackup(JSON.stringify(exported));
    if ('error' in parsed) throw new Error(parsed.error);
    expect(parsed.backup.foods.length).toBe(state.foods.length);
    expect(parsed.backup.days.find((d) => d.date === state.today)).toMatchObject({
      water: 0,
      creatine: true,
      measurements: { waist: 82 },
    });
    expect(parsed.backup.workouts.length).toBe(state.workouts.length);
    expect(parsed.backup.stock.length).toBe(state.stock.length);

    const meal = state.meals[0];
    data.deleteMeal(meal.id);
    data.setWater(7);
    const newer = data.saveFood({ name: 'Added after export', proteinPer100g: 10, ...noMacros });
    await until((s) => !s.meals.some((m) => m.id === meal.id) && s.day.water === 7);

    data.importBackup(parsed.backup);
    await until((s) => s.meals.some((m) => m.id === meal.id) && s.day.water === 0);
    expect(state.foods.some((f) => f.id === newer)).toBe(true);
  });

  it('adds the plan to an existing account without overwriting changed exercises', async () => {
    await until((s) => !s.syncing);
    const { db, auth } = getServices();
    const uid = auth.currentUser!.uid;
    // Stop the running copy first, or it would see the plan go missing and seed it straight back.
    data.dispose();
    await deleteDoc(doc(db, 'users', uid, 'settings', 'plan'));
    await setDoc(doc(db, 'users', uid, 'exercises', 'ex-bench-press'), { name: 'My bench', repMin: 5, repMax: 5, stepKg: 2.5 });
    await deleteDoc(doc(db, 'users', uid, 'exercises', 'ex-hammer-curl'));
    data = new ForgeData(uid, (next) => (state = next));
    state = data.state;
    await until((s) => s.plan !== null && s.exercises.some((e) => e.id === 'ex-hammer-curl'));
    await until((s) => s.exercises.find((e) => e.id === 'ex-bench-press')?.libraryId === 'Barbell_Bench_Press_-_Medium_Grip');
    expect(state.exercises.find((e) => e.id === 'ex-bench-press')).toMatchObject({ name: 'My bench', repMin: 5 });
  });

  it('keeps stock: adds an item with a photo, takes some out and logs it, thaws it, and removes it when used up', async () => {
    const rice = find('Rice, white, cooked');
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
    const id = data.saveStockItem({
      name: 'Rice prep', kind: 'prep', place: 'freezer', amount: 3, unit: 'portions',
      storedOn: state.today, useBy: null, foodId: rice.id, gramsEach: 200, photo,
    });
    await until((s) => s.stock.some((item) => item.id === id) && !s.syncing);
    expect(state.stock.find((item) => item.id === id)).toMatchObject({ amount: 3, photo });

    const entries = state.day.entries.length;
    expect(data.useStock(state.stock.find((item) => item.id === id)!, 1, 200)).toBe(false);
    await until((s) => s.stock.find((item) => item.id === id)?.amount === 2 && s.day.entries.length === entries + 1);
    expect(state.day.entries.at(-1)).toMatchObject({ name: 'Rice, white, cooked', grams: 200 });

    data.moveStock(state.stock.find((item) => item.id === id)!, 'fridge', '2026-12-16');
    await until((s) => s.stock.find((item) => item.id === id)?.place === 'fridge');

    expect(data.useStock(state.stock.find((item) => item.id === id)!, 2, null)).toBe(true);
    await until((s) => !s.stock.some((item) => item.id === id) && !s.syncing);
    expect(state.day.entries.length).toBe(entries + 1);
    for (const entry of state.day.entries) data.removeEntry(entry.id);
    await until((s) => s.day.entries.length === 0);
  });

  it('fills calories, carbs and fat into starter foods saved before they were tracked, leaving edited ones alone', async () => {
    await until((s) => !s.syncing);
    const { db, auth } = getServices();
    const uid = auth.currentUser!.uid;
    data.dispose();
    await setDoc(doc(db, 'users', uid, 'foods', 'seed-oats-dry'), { name: 'Oats, dry', proteinPer100g: 13, favorite: false, lastUsed: null });
    await setDoc(doc(db, 'users', uid, 'foods', 'seed-almonds'), { name: 'My almonds', proteinPer100g: 20, favorite: false, lastUsed: null });
    // Calories already filled by the earlier release, sodium not yet.
    await setDoc(doc(db, 'users', uid, 'foods', 'seed-peanut-butter'), { name: 'Peanut butter', proteinPer100g: 22, kcalPer100g: 600, carbsPer100g: 20, fatPer100g: 50, favorite: false, lastUsed: null });
    data = new ForgeData(uid, (next) => (state = next));
    state = data.state;
    await until((s) => s.foods.find((f) => f.id === 'seed-oats-dry')?.kcalPer100g === 389);
    await until((s) => s.foods.find((f) => f.id === 'seed-peanut-butter')?.sodiumPer100g === 426);
    expect(state.foods.find((f) => f.id === 'seed-peanut-butter')).toMatchObject({ kcalPer100g: 600 });
    expect(state.foods.find((f) => f.id === 'seed-oats-dry')).toMatchObject({ sodiumPer100g: 6 });
    expect(state.foods.find((f) => f.id === 'seed-almonds')).toMatchObject({ name: 'My almonds', kcalPer100g: null, sodiumPer100g: null });
  });

  it('finishes syncing every change', async () => {
    await until((s) => !s.syncing);
    expect(state.error).toBe('');
  });
});

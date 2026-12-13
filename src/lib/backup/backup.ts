import { NUTRITION_LIMITS, type Nutrition } from '../calc/nutrition';
import { PLAN_LIMITS, type Plan } from '../calc/plan';
import { isFoodPhoto, isPlace, isUnit, STOCK_LIMITS, type StockItem } from '../calc/stock';
import { MEASUREMENT_CM, MEASUREMENTS, type Measurements } from '../calc/progress';
import { DAY_TYPES, type DayType } from '../calc/training';
import { LIMITS, REST_SECONDS } from '../calc/validate';

export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024;
export const WATER = { goalMin: 1, goalMax: 20, goalDefault: 8, max: 30, glassMl: 250 } as const;

export interface BackupProfile {
  proteinFactor: number;
  weightKg: number | null;
  restSeconds: number;
  waterGoal: number;
  calorieGoal: number | null;
}

export interface BackupSplit {
  order: DayType[];
  anchorDate: string;
  anchorIndex: number;
  routines: { push: string[]; pull: string[]; legs: string[] };
}

export interface BackupFood extends Nutrition {
  id: string;
  name: string;
  favorite: boolean;
  lastUsed: number | null;
  barcode: string | null;
}

export interface BackupMealItem extends Nutrition {
  foodId: string;
  name: string;
  grams: number;
}

export interface BackupMeal {
  id: string;
  name: string;
  items: BackupMealItem[];
}

export interface BackupEntry extends BackupMealItem {
  id: string;
  at: number;
}

export interface BackupDay {
  date: string;
  entries: BackupEntry[];
  proteinTarget: number | null;
  bodyWeightKg: number | null;
  water: number;
  creatine: boolean;
  measurements: Measurements;
}

export interface BackupExercise {
  id: string;
  name: string;
  repMin: number;
  repMax: number;
  stepKg: number;
  libraryId: string | null;
}

export interface BackupWorkout {
  date: string;
  /** Workouts from the old rotation. */
  dayType: DayType | null;
  routineId: string | null;
  routineName: string | null;
  startedAt: number | null;
  finishedAt: number | null;
  exercises: { exerciseId: string; name: string; order: number; sets: { kg: number; reps: number }[] }[];
}

export interface Backup {
  app: 'forge';
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  profile: BackupProfile | null;
  /** The old push, pull, legs rotation; kept so older files still import. */
  split: BackupSplit | null;
  plan: Plan | null;
  foods: BackupFood[];
  meals: BackupMeal[];
  days: BackupDay[];
  exercises: BackupExercise[];
  workouts: BackupWorkout[];
  /** Freezer, fridge and cupboard items, photos included. */
  stock: StockItem[];
}

export interface BackupCounts {
  foods: number;
  meals: number;
  days: number;
  exercises: number;
  workouts: number;
  stock: number;
  settings: boolean;
}

export function countBackup(backup: Backup): BackupCounts {
  return {
    foods: backup.foods.length,
    meals: backup.meals.length,
    days: backup.days.length,
    exercises: backup.exercises.length,
    workouts: backup.workouts.length,
    stock: backup.stock.length,
    settings: backup.profile !== null || backup.split !== null || backup.plan !== null,
  };
}

class Invalid extends Error {}

type Raw = Record<string, unknown>;

function object(value: unknown, where: string): Raw {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Invalid(`${where} is not an object`);
  return value as Raw;
}

function list(value: unknown, where: string, max: number): unknown[] {
  if (!Array.isArray(value)) throw new Invalid(`${where} is not a list`);
  if (value.length > max) throw new Invalid(`${where} has more than ${max} items`);
  return value;
}

function number(
  value: unknown,
  where: string,
  min: number,
  max: number,
  whole = false,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (whole && !Number.isInteger(value))) {
    throw new Invalid(`${where} must be ${whole ? 'a whole number' : 'a number'} from ${min} to ${max}`);
  }
  return value;
}

function orNull<T>(value: unknown, read: (value: unknown) => T): T | null {
  return value === null || value === undefined ? null : read(value);
}

function text(value: unknown, where: string, max: number): string {
  if (typeof value !== 'string') throw new Invalid(`${where} must be text`);
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > max) throw new Invalid(`${where} must be 1 to ${max} characters`);
  return trimmed;
}

/** Document IDs: letters, digits, "-" and "_", so they can never form a path or field path. */
function id(value: unknown, where: string): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value)) throw new Invalid(`${where} has an invalid ID`);
  return value;
}

function date(value: unknown, where: string): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Invalid(`${where} has an invalid date`);
  const [y, m, d] = value.split('-').map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) throw new Invalid(`${where} has an invalid date`);
  return value;
}

function barcode(value: unknown, where: string): string {
  if (typeof value !== 'string' || !/^\d{8,14}$/.test(value)) throw new Invalid(`${where} has an invalid barcode`);
  return value;
}

function bool(value: unknown, where: string): boolean {
  if (typeof value !== 'boolean') throw new Invalid(`${where} must be true or false`);
  return value;
}

function dayType(value: unknown, where: string): DayType {
  if (!DAY_TYPES.includes(value as DayType)) throw new Invalid(`${where} has an unknown day type`);
  return value as DayType;
}

const unique = <T>(items: T[], key: (item: T) => string, where: string): T[] => {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(key(item))) throw new Invalid(`${where} lists ${key(item)} twice`);
    seen.add(key(item));
  }
  return items;
};

/** Files saved before measurements existed have none, which reads as an empty set. */
function measurements(value: unknown, where: string): Measurements {
  if (value === null || value === undefined) return {};
  const raw = object(value, where);
  const result: Measurements = {};
  for (const { key, label } of MEASUREMENTS) {
    if (raw[key] === undefined) continue;
    result[key] = number(raw[key], `${where} ${label.toLowerCase()}`, MEASUREMENT_CM.min, MEASUREMENT_CM.max);
  }
  return result;
}

/** Files saved before calories were tracked have none, which reads as not entered. */
function nutrition(raw: Raw, where: string): Nutrition {
  const optional = (key: 'kcalPer100g' | 'carbsPer100g' | 'fatPer100g' | 'sodiumPer100g', label: string) =>
    orNull(raw[key], (v) => number(v, `${where} ${label} per 100 g`, NUTRITION_LIMITS[key].min, NUTRITION_LIMITS[key].max));
  return {
    proteinPer100g: number(raw.proteinPer100g, `${where} protein per 100 g`, 0, 100),
    kcalPer100g: optional('kcalPer100g', 'calories'),
    carbsPer100g: optional('carbsPer100g', 'carbs'),
    fatPer100g: optional('fatPer100g', 'fat'),
    sodiumPer100g: optional('sodiumPer100g', 'sodium'),
  };
}

const time = (value: unknown, where: string) => orNull(value, (v) => number(v, where, 0, 8.64e15));

function mealItem(value: unknown, where: string): BackupMealItem {
  const raw = object(value, where);
  return {
    foodId: id(raw.foodId, where),
    name: text(raw.name, `${where} name`, LIMITS.nameLength),
    ...nutrition(raw, where),
    grams: number(raw.grams, `${where} grams`, LIMITS.grams.min, LIMITS.grams.max),
  };
}

function plan(value: unknown): Plan {
  const p = object(value, 'Weekly plan');
  const routines = unique(
    list(p.routines, 'Routines', PLAN_LIMITS.routines).map((value, i) => {
      const r = object(value, `Routine ${i + 1}`);
      return {
        id: id(r.id, `Routine ${i + 1}`),
        name: text(r.name, `Routine ${i + 1} name`, LIMITS.nameLength),
        items: list(r.items, `Routine ${i + 1} exercises`, PLAN_LIMITS.items).map((item, j) => {
          const it = object(item, `Routine ${i + 1} exercise ${j + 1}`);
          return {
            exerciseId: id(it.exerciseId, `Routine ${i + 1} exercise ${j + 1}`),
            sets: number(it.sets, `Routine ${i + 1} exercise ${j + 1} sets`, PLAN_LIMITS.sets.min, PLAN_LIMITS.sets.max, true),
            reps: number(it.reps, `Routine ${i + 1} exercise ${j + 1} reps`, PLAN_LIMITS.reps.min, PLAN_LIMITS.reps.max, true),
          };
        }),
      };
    }),
    (r) => r.id,
    'Routines',
  );
  const ids = routines.map((r) => r.id);
  const week = list(p.week, 'Week', 7).map((v, i) => orNull(v, (x) => {
    const routine = id(x, `Week day ${i + 1}`);
    if (!ids.includes(routine)) throw new Invalid(`Week day ${i + 1} names a routine that is not in the file`);
    return routine;
  }));
  if (week.length !== 7) throw new Invalid('Week must have 7 days');
  return { routines, week, today: null };
}

/** Rebuilds a backup from only the fields Forge knows, rejecting the whole file if any value is wrong. */
export function parseBackup(json: string): { backup: Backup } | { error: string } {
  if (json.length > MAX_BACKUP_BYTES) return { error: 'This file is larger than 10 MB, so it is not a Forge backup.' };
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch {
    return { error: 'This file is not a Forge backup (it is not valid JSON).' };
  }
  try {
    const raw = object(data, 'The file');
    if (raw.app !== 'forge') throw new Invalid('The file is not a Forge backup');
    if (raw.version !== BACKUP_VERSION) throw new Invalid(`The backup is version ${String(raw.version)}; this Forge reads version ${BACKUP_VERSION}`);

    const profile = orNull(raw.profile, (value) => {
      const p = object(value, 'Settings');
      return {
        proteinFactor: number(p.proteinFactor, 'Protein factor', 1.4, 2),
        weightKg: orNull(p.weightKg, (w) => number(w, 'Body weight', LIMITS.weightKg.min, LIMITS.weightKg.max)),
        restSeconds: number(p.restSeconds, 'Rest timer', REST_SECONDS.min, REST_SECONDS.max, true),
        waterGoal: number(p.waterGoal, 'Water goal', WATER.goalMin, WATER.goalMax, true),
        calorieGoal: orNull(p.calorieGoal, (v) =>
          number(v, 'Calorie goal', NUTRITION_LIMITS.calorieGoal.min, NUTRITION_LIMITS.calorieGoal.max, true),
        ),
      };
    });

    const split = orNull(raw.split, (value) => {
      const s = object(value, 'Split');
      const order = list(s.order, 'Split order', 14).map((d, i) => dayType(d, `Split day ${i + 1}`));
      if (order.length === 0) throw new Invalid('Split order is empty');
      const routines = object(s.routines, 'Routines');
      const ids = (key: string) => list(routines[key], `${key} routine`, 50).map((v, i) => id(v, `${key} routine item ${i + 1}`));
      return {
        order,
        anchorDate: date(s.anchorDate, 'Split'),
        anchorIndex: number(s.anchorIndex, 'Split position', 0, order.length - 1, true),
        routines: { push: ids('push'), pull: ids('pull'), legs: ids('legs') },
      };
    });

    const foods = unique(
      list(raw.foods, 'Foods', 5000).map((value, i) => {
        const f = object(value, `Food ${i + 1}`);
        return {
          id: id(f.id, `Food ${i + 1}`),
          name: text(f.name, `Food ${i + 1} name`, LIMITS.nameLength),
          ...nutrition(f, `Food ${i + 1}`),
          favorite: bool(f.favorite, `Food ${i + 1} favorite`),
          lastUsed: orNull(f.lastUsed, (v) => number(v, `Food ${i + 1} last used`, 0, 8.64e15)),
          barcode: orNull(f.barcode, (v) => barcode(v, `Food ${i + 1}`)),
        };
      }),
      (f) => f.id,
      'Foods',
    );

    const meals = unique(
      list(raw.meals, 'Meals', 1000).map((value, i) => {
        const m = object(value, `Meal ${i + 1}`);
        return {
          id: id(m.id, `Meal ${i + 1}`),
          name: text(m.name, `Meal ${i + 1} name`, LIMITS.nameLength),
          items: list(m.items, `Meal ${i + 1} items`, 50).map((item, j) => mealItem(item, `Meal ${i + 1} item ${j + 1}`)),
        };
      }),
      (m) => m.id,
      'Meals',
    );

    const days = unique(
      list(raw.days, 'Days', 20000).map((value, i) => {
        const d = object(value, `Day ${i + 1}`);
        const day = date(d.date, `Day ${i + 1}`);
        return {
          date: day,
          entries: unique(
            list(d.entries, `${day} food log`, 200).map((entry, j) => {
              const where = `${day} entry ${j + 1}`;
              const e = object(entry, where);
              return { id: id(e.id, where), ...mealItem(e, where), at: number(e.at, `${where} time`, 0, 8.64e15) };
            }),
            (e) => e.id,
            `${day} food log`,
          ),
          proteinTarget: orNull(d.proteinTarget, (v) => number(v, `${day} protein target`, 0, 1000)),
          bodyWeightKg: orNull(d.bodyWeightKg, (v) => number(v, `${day} body weight`, LIMITS.weightKg.min, LIMITS.weightKg.max)),
          water: number(d.water ?? 0, `${day} water`, 0, WATER.max, true),
          creatine: bool(d.creatine ?? false, `${day} creatine`),
          measurements: measurements(d.measurements, `${day} measurements`),
        };
      }),
      (d) => d.date,
      'Days',
    );

    const exercises = unique(
      list(raw.exercises, 'Exercises', 1000).map((value, i) => {
        const e = object(value, `Exercise ${i + 1}`);
        const repMin = number(e.repMin, `Exercise ${i + 1} lowest reps`, LIMITS.reps.min, LIMITS.reps.max, true);
        const repMax = number(e.repMax, `Exercise ${i + 1} highest reps`, repMin, LIMITS.reps.max, true);
        return {
          id: id(e.id, `Exercise ${i + 1}`),
          name: text(e.name, `Exercise ${i + 1} name`, LIMITS.nameLength),
          repMin,
          repMax,
          stepKg: number(e.stepKg, `Exercise ${i + 1} weight step`, LIMITS.stepKg.min, LIMITS.stepKg.max),
          libraryId: orNull(e.libraryId, (v) => id(v, `Exercise ${i + 1} library link`)),
        };
      }),
      (e) => e.id,
      'Exercises',
    );

    const workouts = unique(
      list(raw.workouts, 'Workouts', 20000).map((value, i) => {
        const w = object(value, `Workout ${i + 1}`);
        const day = date(w.date, `Workout ${i + 1}`);
        return {
          date: day,
          dayType: orNull(w.dayType, (v) => dayType(v, `Workout ${day}`)),
          routineId: orNull(w.routineId, (v) => id(v, `Workout ${day} routine`)),
          routineName: orNull(w.routineName, (v) => text(v, `Workout ${day} routine name`, LIMITS.nameLength)),
          startedAt: time(w.startedAt, `Workout ${day} start time`),
          finishedAt: time(w.finishedAt, `Workout ${day} finish time`),
          exercises: unique(
            list(w.exercises, `Workout ${day} exercises`, 50).map((value, j) => {
              const where = `Workout ${day} exercise ${j + 1}`;
              const e = object(value, where);
              return {
                exerciseId: id(e.exerciseId, where),
                name: text(e.name, `${where} name`, LIMITS.nameLength),
                order: number(e.order, `${where} order`, 0, 1000, true),
                sets: list(e.sets, `${where} sets`, 50).map((set, k) => {
                  const s = object(set, `${where} set ${k + 1}`);
                  return {
                    kg: number(s.kg, `${where} set ${k + 1} kg`, LIMITS.setKg.min, LIMITS.setKg.max),
                    reps: number(s.reps, `${where} set ${k + 1} reps`, LIMITS.reps.min, LIMITS.reps.max, true),
                  };
                }),
              };
            }),
            (e) => e.exerciseId,
            `Workout ${day}`,
          ),
        };
      }),
      (w) => w.date,
      'Workouts',
    );

    // Files from before stock was tracked have none.
    const stock = unique(
      list(raw.stock ?? [], 'Stock', 2000).map((value, i) => {
        const where = `Stock item ${i + 1}`;
        const s = object(value, where);
        if (!isPlace(s.place)) throw new Invalid(`${where} has an unknown place`);
        if (!isUnit(s.unit)) throw new Invalid(`${where} has an unknown unit`);
        if (s.kind !== 'prep' && s.kind !== 'bought') throw new Invalid(`${where} has an unknown kind`);
        if (s.photo !== null && s.photo !== undefined && !isFoodPhoto(s.photo)) throw new Invalid(`${where} photo is not a Forge photo`);
        return {
          id: id(s.id, where),
          name: text(s.name, `${where} name`, LIMITS.nameLength),
          kind: s.kind,
          place: s.place,
          amount: number(s.amount, `${where} amount`, STOCK_LIMITS.amount.min, STOCK_LIMITS.amount.max),
          unit: s.unit,
          storedOn: date(s.storedOn, where),
          useBy: orNull(s.useBy, (v) => date(v, `${where} use-by`)),
          foodId: orNull(s.foodId, (v) => id(v, `${where} food link`)),
          gramsEach: orNull(s.gramsEach, (v) => number(v, `${where} grams each`, STOCK_LIMITS.gramsEach.min, STOCK_LIMITS.gramsEach.max)),
          photo: (s.photo as string | null | undefined) ?? null,
        } satisfies StockItem;
      }),
      (s) => s.id,
      'Stock',
    );

    return {
      backup: {
        app: 'forge',
        version: BACKUP_VERSION,
        exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt.slice(0, 40) : '',
        profile,
        split,
        plan: orNull(raw.plan, (value) => plan(value)),
        foods,
        meals,
        days,
        exercises,
        workouts,
        stock,
      },
    };
  } catch (error) {
    if (error instanceof Invalid) return { error: `${error.message}. Nothing was imported.` };
    throw error;
  }
}

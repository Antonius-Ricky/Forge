import { FirebaseError } from 'firebase/app';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  documentId,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { addDays, localDateKey } from '../calc/dates';
import { MEASUREMENT_KEYS, type MeasurementKey, type Measurements } from '../calc/progress';
import { totals, type Nutrition, type Totals } from '../calc/nutrition';
import { DEFAULT_FACTOR, proteinTarget, totalProtein } from '../calc/protein';
import { PLAN_LIMITS, routineOn, type Plan, type PlanItem, type PlanToday, type Routine } from '../calc/plan';
import { bestsFor, DAY_LABELS, DAY_TYPES, recordFor, type DayType, type SetEntry } from '../calc/training';
import { isFoodPhoto, isPlace, isUnit, type StockItem } from '../calc/stock';
import { REST_SECONDS } from '../calc/validate';
import { BACKUP_VERSION, WATER, type Backup } from '../backup/backup';
import { STARTER_FOODS, starterFoodId } from '../seed/foods';
import { HEVY_PLAN, SEED_EXERCISES } from '../seed/training';
import { getServices } from './firebase';

export interface Profile {
  proteinFactor: number;
  weightKg: number | null;
  restSeconds: number;
  waterGoal: number;
  /** Optional daily calories; null shows totals without a goal. */
  calorieGoal: number | null;
}

export interface MealItem extends Nutrition {
  foodId: string;
  name: string;
  grams: number;
}

export interface Meal {
  id: string;
  name: string;
  items: MealItem[];
}

export interface Exercise {
  id: string;
  name: string;
  repMin: number;
  repMax: number;
  stepKg: number;
  /** The Free Exercise DB entry with photos, instructions and muscles, if one is linked. */
  libraryId: string | null;
}

export interface WorkoutExercise {
  exerciseId: string;
  name: string;
  order: number;
  sets: SetEntry[];
}

/** One document per date; the ID is the date. */
export interface Workout {
  date: string;
  /** The routine's name at the time, or Push/Pull/Legs for workouts from the old rotation. */
  label: string;
  routineId: string | null;
  exercises: WorkoutExercise[];
  /** When the first set was logged, in ms. Null for workouts from before times were kept. */
  startedAt: number | null;
  /** When Finish workout was tapped; cleared again if more sets are logged. */
  finishedAt: number | null;
}

export interface Food extends Nutrition {
  id: string;
  name: string;
  favorite: boolean;
  lastUsed: number | null;
  /** Set when the food was added from a scan, so the next scan opens it straight away. */
  barcode: string | null;
}

/** A copy of the food at logging time, so editing the food later leaves past days unchanged. */
export interface FoodEntry extends Nutrition {
  id: string;
  foodId: string;
  name: string;
  grams: number;
  at: number;
}

export interface Day {
  exists: boolean;
  entries: FoodEntry[];
  bodyWeightKg: number | null;
  water: number;
  creatine: boolean;
  measurements: Measurements;
}

/** What Progress needs from one past day. */
export interface HistoryDay {
  date: string;
  eaten: number;
  kcal: number;
  target: number | null;
  bodyWeightKg: number | null;
  measurements: Measurements;
}

/** Progress loads this many days back: a year of charts plus room for streaks. */
export const HISTORY_DAYS = 400;

export interface ForgeState {
  ready: boolean;
  syncing: boolean;
  error: string;
  today: string;
  profile: Profile | null;
  foods: Food[];
  meals: Meal[];
  day: Day;
  eaten: number;
  /** Today's protein, calories, carbs and fat. */
  totals: Totals;
  target: number | null;
  remaining: number | null;
  plan: Plan | null;
  /** Today's routine, or null on a rest day. */
  routine: Routine | null;
  /** Exercises added for today only, on top of the routine. */
  extras: string[];
  exercises: Exercise[];
  workouts: Workout[];
  workout: Workout | null;
  /** Food kept in the freezer, fridge or cupboard, in no set order. */
  stock: StockItem[];
  /** Past days, oldest first. Null until Progress has asked for them and they have loaded. */
  history: HistoryDay[] | null;
}

type Source = 'profile' | 'foods' | 'meals' | 'day' | 'plan' | 'exercises' | 'workouts' | 'stock';
const SOURCES = 8;

const isDayType = (value: unknown): value is DayType => DAY_TYPES.includes(value as DayType);

const whole = (value: unknown, min: number, max: number, fallback: number): number => {
  const n = number(value);
  return n !== null && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

function readPlan(data: Record<string, unknown>): Plan {
  const stored = (data.routines ?? {}) as Record<string, Record<string, unknown> | null>;
  const routines = Object.entries(stored)
    .filter(([, value]) => value && typeof value === 'object')
    .map(([id, value]) => ({
      id,
      name: text(value!.name) || 'Routine',
      order: number(value!.order) ?? 0,
      items: (Array.isArray(value!.items) ? value!.items : []).flatMap((item: Record<string, unknown>): PlanItem[] =>
        typeof item?.exerciseId === 'string'
          ? [{
              exerciseId: item.exerciseId,
              sets: whole(item.sets, PLAN_LIMITS.sets.min, PLAN_LIMITS.sets.max, 3),
              reps: whole(item.reps, PLAN_LIMITS.reps.min, PLAN_LIMITS.reps.max, 8),
            }]
          : [],
      ),
    }))
    .sort((a, b) => a.order - b.order)
    .map(({ id, name, items }) => ({ id, name, items }));
  const ids = new Set(routines.map((r) => r.id));
  const storedWeek = Array.isArray(data.week) ? data.week : [];
  const week = Array.from({ length: 7 }, (_, i) => (typeof storedWeek[i] === 'string' && ids.has(storedWeek[i]) ? storedWeek[i] : null));
  const t = data.today as Record<string, unknown> | null | undefined;
  const today: PlanToday | null =
    t && typeof t === 'object' && typeof t.date === 'string'
      ? {
          date: t.date,
          swapped: t.swapped === true,
          routineId: typeof t.routineId === 'string' && ids.has(t.routineId) ? t.routineId : null,
          extras: Array.isArray(t.extras) ? t.extras.filter((id): id is string => typeof id === 'string') : [],
        }
      : null;
  return { routines, week, today };
}

function readExercise(id: string, data: Record<string, unknown>): Exercise {
  return {
    id,
    name: text(data.name),
    repMin: number(data.repMin) ?? 8,
    repMax: number(data.repMax) ?? 12,
    stepKg: number(data.stepKg) ?? 2.5,
    libraryId: text(data.libraryId) || null,
  };
}

/** Protein per 100 g is required; the others stay null when they were never entered. */
function readNutrition(data: Record<string, unknown>): Nutrition | null {
  const proteinPer100g = number(data.proteinPer100g);
  if (proteinPer100g === null) return null;
  return {
    proteinPer100g,
    kcalPer100g: number(data.kcalPer100g),
    carbsPer100g: number(data.carbsPer100g),
    fatPer100g: number(data.fatPer100g),
    sodiumPer100g: number(data.sodiumPer100g),
  };
}

const nutritionOf = ({ proteinPer100g, kcalPer100g, carbsPer100g, fatPer100g, sodiumPer100g }: Nutrition): Nutrition => ({
  proteinPer100g,
  kcalPer100g,
  carbsPer100g,
  fatPer100g,
  sodiumPer100g,
});

function readFood(id: string, data: Record<string, unknown>): Food {
  return {
    id,
    name: text(data.name),
    ...(readNutrition(data) ?? { proteinPer100g: 0, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null }),
    favorite: data.favorite === true,
    lastUsed: number(data.lastUsed),
    barcode: text(data.barcode) || null,
  };
}

const dateKey = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

function readStock(id: string, data: Record<string, unknown>): StockItem {
  const amount = number(data.amount);
  const gramsEach = number(data.gramsEach);
  return {
    id,
    name: text(data.name) || 'Food',
    kind: data.kind === 'bought' ? 'bought' : 'prep',
    place: isPlace(data.place) ? data.place : 'freezer',
    amount: amount !== null && amount >= 0 ? amount : 0,
    unit: isUnit(data.unit) ? data.unit : 'portions',
    storedOn: dateKey(data.storedOn) ?? '1970-01-01',
    useBy: dateKey(data.useBy),
    foodId: text(data.foodId) || null,
    gramsEach: gramsEach !== null && gramsEach > 0 ? gramsEach : null,
    photo: isFoodPhoto(data.photo) ? data.photo : null,
  };
}

function readMealItems(value: unknown): MealItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const grams = number(item?.grams);
    const nutrition = item && typeof item === 'object' ? readNutrition(item) : null;
    if (grams === null || nutrition === null) return [];
    return [{ foodId: text(item.foodId), name: text(item.name), ...nutrition, grams }];
  });
}

function readDay(exists: boolean, data: Record<string, unknown> | undefined): Day {
  return {
    exists,
    entries: readEntries(data?.entries),
    bodyWeightKg: number(data?.bodyWeightKg),
    water: number(data?.water) ?? 0,
    creatine: data?.creatine === true,
    measurements: readMeasurements(data?.measurements),
  };
}

function readMeasurements(value: unknown): Measurements {
  if (!value || typeof value !== 'object') return {};
  const stored = value as Record<string, unknown>;
  const result: Measurements = {};
  for (const key of MEASUREMENT_KEYS) {
    const cm = number(stored[key]);
    if (cm !== null) result[key] = cm;
  }
  return result;
}

function readSets(value: unknown): SetEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((set) => {
    const kg = number(set?.kg);
    const reps = number(set?.reps);
    return kg === null || reps === null ? [] : [{ kg, reps }];
  });
}

function readWorkout(date: string, data: Record<string, unknown>): Workout {
  const exercises = Object.entries((data.exercises ?? {}) as Record<string, Record<string, unknown>>)
    .map(([exerciseId, entry]) => ({
      exerciseId,
      name: text(entry?.name),
      order: number(entry?.order) ?? 0,
      sets: readSets(entry?.sets),
    }))
    .filter((entry) => entry.sets.length > 0)
    .sort((a, b) => a.order - b.order);
  const label = text(data.routineName) || (isDayType(data.dayType) ? DAY_LABELS[data.dayType] : 'Workout');
  return {
    date,
    label,
    routineId: text(data.routineId) || null,
    exercises,
    startedAt: number(data.startedAt),
    finishedAt: number(data.finishedAt),
  };
}

const number = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;
const text = (value: unknown): string => (typeof value === 'string' ? value : '');

function readEntries(value: unknown): FoodEntry[] {
  if (!value || typeof value !== 'object') return [];
  return Object.entries(value as Record<string, Record<string, unknown> | null>)
    .flatMap(([id, entry]) => {
      const grams = number(entry?.grams);
      const nutrition = entry ? readNutrition(entry) : null;
      if (!entry || grams === null || nutrition === null) return [];
      const name = text(entry.name);
      return [{ id, foodId: text(entry.foodId), name, ...nutrition, grams, at: number(entry.at) ?? 0 }];
    })
    .sort((a, b) => a.at - b.at);
}

/** Live view of one user's data. Writes return at once: Firestore keeps them on the phone until it is online. */
export class ForgeData {
  #uid: string;
  #onChange: (state: ForgeState) => void;
  #state: ForgeState;
  #loaded = new Set<Source>();
  #pending = new Set<Source>();
  #stops: Unsubscribe[] = [];
  #stopDay: Unsubscribe = () => {};
  #stopHistory: Unsubscribe | null = null;
  #seeded = false;
  #seededPlan = false;
  #filledStarters = false;
  #planMissing = false;
  #exercisesFromServer = false;
  #timer: ReturnType<typeof setInterval>;

  constructor(uid: string, onChange: (state: ForgeState) => void) {
    this.#uid = uid;
    this.#onChange = onChange;
    this.#state = {
      ready: false,
      syncing: false,
      error: '',
      today: localDateKey(new Date()),
      profile: null,
      foods: [],
      meals: [],
      day: { exists: false, entries: [], bodyWeightKg: null, water: 0, creatine: false, measurements: {} },
      eaten: 0,
      totals: totals([]),
      target: null,
      remaining: null,
      plan: null,
      routine: null,
      extras: [],
      exercises: [],
      workouts: [],
      workout: null,
      stock: [],
      history: null,
    };

    this.#stops.push(
      onSnapshot(
        this.#profileRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('profile', snapshot.metadata.hasPendingWrites);
          if (!snapshot.exists()) {
            if (!snapshot.metadata.fromCache) this.#seed();
            return;
          }
          const data = snapshot.data();
          const profile = {
            proteinFactor: number(data.proteinFactor) ?? DEFAULT_FACTOR,
            weightKg: number(data.weightKg),
            restSeconds: number(data.restSeconds) ?? REST_SECONDS.default,
            waterGoal: number(data.waterGoal) ?? WATER.goalDefault,
            calorieGoal: number(data.calorieGoal),
          };
          this.#loaded.add('profile');
          this.#update({ profile });
        },
        (error) => this.#fail(error),
      ),
      onSnapshot(
        this.#foodsRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('foods', snapshot.metadata.hasPendingWrites);
          const foods = snapshot.docs
            .map((food) => readFood(food.id, food.data()))
            .sort((a, b) => a.name.localeCompare(b.name));
          this.#loaded.add('foods');
          this.#update({ foods });
          if (!snapshot.metadata.fromCache) this.#fillStarterMacros(snapshot.docs);
        },
        (error) => this.#fail(error),
      ),
      onSnapshot(
        this.#mealsRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('meals', snapshot.metadata.hasPendingWrites);
          const meals = snapshot.docs
            .map((meal) => ({ id: meal.id, name: text(meal.data().name), items: readMealItems(meal.data().items) }))
            .sort((a, b) => a.name.localeCompare(b.name));
          this.#loaded.add('meals');
          this.#update({ meals });
        },
        (error) => this.#fail(error),
      ),
      onSnapshot(
        this.#planRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('plan', snapshot.metadata.hasPendingWrites);
          if (!snapshot.exists()) {
            if (!snapshot.metadata.fromCache) {
              this.#planMissing = true;
              this.#seedPlan();
            }
            return;
          }
          this.#loaded.add('plan');
          this.#update({ plan: readPlan(snapshot.data()) });
        },
        (error) => this.#fail(error),
      ),
      onSnapshot(
        this.#exercisesRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('exercises', snapshot.metadata.hasPendingWrites);
          const exercises = snapshot.docs
            .map((entry) => readExercise(entry.id, entry.data()))
            .sort((a, b) => a.name.localeCompare(b.name));
          this.#loaded.add('exercises');
          this.#update({ exercises });
          if (!snapshot.metadata.fromCache) {
            this.#exercisesFromServer = true;
            this.#seedPlan();
          }
        },
        (error) => this.#fail(error),
      ),
      onSnapshot(
        this.#workoutsRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('workouts', snapshot.metadata.hasPendingWrites);
          const workouts = snapshot.docs
            .map((entry) => readWorkout(entry.id, entry.data()))
            .sort((a, b) => a.date.localeCompare(b.date));
          this.#loaded.add('workouts');
          this.#update({ workouts });
        },
        (error) => this.#fail(error),
      ),
    );
    this.#stops.push(
      onSnapshot(
        this.#stockRef(),
        { includeMetadataChanges: true },
        (snapshot) => {
          this.#track('stock', snapshot.metadata.hasPendingWrites);
          this.#loaded.add('stock');
          this.#update({ stock: snapshot.docs.map((entry) => readStock(entry.id, entry.data())) });
        },
        (error) => this.#fail(error),
      ),
    );
    this.#watchDay();

    this.#timer = setInterval(this.refreshDate, 60_000);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.refreshDate);
    }
  }

  get state(): ForgeState {
    return this.#state;
  }

  /** Moves to a new day document after midnight. */
  refreshDate = (): void => {
    const today = localDateKey(new Date());
    if (today === this.#state.today) return;
    this.#update({ today });
    this.#watchDay();
  };

  logFood(food: Food, grams: number): void {
    const id = crypto.randomUUID();
    const at = Date.now();
    const entry = { foodId: food.id, name: food.name, ...nutritionOf(food), grams, at };
    this.#run(setDoc(this.#dayRef(), { entries: { [id]: entry }, ...this.#targetField() }, { merge: true }));
    this.#run(updateDoc(doc(this.#foodsRef(), food.id), { lastUsed: at }));
  }

  updateEntry(id: string, grams: number): void {
    this.#run(updateDoc(this.#dayRef(), { [`entries.${id}.grams`]: grams }));
  }

  removeEntry(id: string): void {
    this.#run(updateDoc(this.#dayRef(), { [`entries.${id}`]: deleteField() }));
  }

  setWeight(weightKg: number): void {
    const factor = this.#state.profile?.proteinFactor ?? DEFAULT_FACTOR;
    const batch = writeBatch(getServices().db);
    batch.set(this.#profileRef(), { weightKg }, { merge: true });
    batch.set(
      this.#dayRef(),
      { bodyWeightKg: weightKg, proteinTarget: proteinTarget(weightKg, factor) },
      { merge: true },
    );
    this.#run(batch.commit());
  }

  setFactor(proteinFactor: number): void {
    this.#run(setDoc(this.#profileRef(), { proteinFactor }, { merge: true }));
    const weightKg = this.#state.profile?.weightKg;
    if (this.#state.day.exists && weightKg) {
      const target = proteinTarget(weightKg, proteinFactor);
      this.#run(setDoc(this.#dayRef(), { proteinTarget: target }, { merge: true }));
    }
  }

  /** Creates a food when no ID is given. Returns the food's ID. A barcode is only set on new foods. */
  saveFood(fields: { name: string } & Nutrition, id?: string, barcode: string | null = null): string {
    if (id) {
      this.#run(updateDoc(doc(this.#foodsRef(), id), fields));
      return id;
    }
    const ref = doc(this.#foodsRef());
    this.#run(setDoc(ref, { ...fields, favorite: false, lastUsed: null, barcode }));
    return ref.id;
  }

  toggleFavorite(food: Food): void {
    this.#run(updateDoc(doc(this.#foodsRef(), food.id), { favorite: !food.favorite }));
  }

  deleteFood(id: string): void {
    this.#run(deleteDoc(doc(this.#foodsRef(), id)));
  }

  /** Logs every item of a saved meal as today's entries, in one write. */
  logMeal(meal: Meal): void {
    const at = Date.now();
    const entries = Object.fromEntries(
      meal.items.map((item, i) => [crypto.randomUUID(), { ...item, at: at + i }]),
    );
    this.#run(setDoc(this.#dayRef(), { entries, ...this.#targetField() }, { merge: true }));
    for (const item of meal.items) {
      if (this.#state.foods.some((food) => food.id === item.foodId)) {
        this.#run(updateDoc(doc(this.#foodsRef(), item.foodId), { lastUsed: at }));
      }
    }
  }

  /** Saves today's food log as a meal. Returns the meal's ID. */
  saveMealFromToday(name: string): string {
    const ref = doc(this.#mealsRef());
    const items = this.#state.day.entries.map((entry) => ({
      foodId: entry.foodId,
      name: entry.name,
      ...nutritionOf(entry),
      grams: entry.grams,
    }));
    this.#run(setDoc(ref, { name, items }));
    return ref.id;
  }

  removeMealItem(meal: Meal, index: number): void {
    const items = meal.items.filter((_, i) => i !== index);
    this.#run(updateDoc(doc(this.#mealsRef(), meal.id), { items }));
  }

  deleteMeal(id: string): void {
    this.#run(deleteDoc(doc(this.#mealsRef(), id)));
  }

  setWater(glasses: number): void {
    const water = Math.max(0, Math.min(WATER.max, glasses));
    this.#run(setDoc(this.#dayRef(), { water }, { merge: true }));
  }

  setCreatine(taken: boolean): void {
    this.#run(setDoc(this.#dayRef(), { creatine: taken }, { merge: true }));
  }

  /** Saves today's measurements in cm; null removes one. */
  setMeasurements(values: Record<MeasurementKey, number | null>): void {
    const measurements = Object.fromEntries(
      MEASUREMENT_KEYS.map((key) => [key, values[key] ?? deleteField()]),
    );
    this.#run(setDoc(this.#dayRef(), { measurements }, { merge: true }));
  }

  /** Starts loading past days for Progress. Safe to call more than once. */
  watchHistory(): void {
    if (this.#stopHistory) return;
    const days = collection(getServices().db, 'users', this.#uid, 'days');
    const since = addDays(this.#state.today, -HISTORY_DAYS);
    this.#stopHistory = onSnapshot(
      query(days, where(documentId(), '>=', since)),
      (snapshot) => {
        const history = snapshot.docs
          .map((entry) => {
            const data = entry.data();
            const day = readDay(true, data);
            return {
              date: entry.id,
              eaten: totalProtein(day.entries),
              kcal: totals(day.entries).kcal,
              target: number(data.proteinTarget),
              bodyWeightKg: day.bodyWeightKg,
              measurements: day.measurements,
            };
          })
          .sort((a, b) => a.date.localeCompare(b.date));
        this.#update({ history });
      },
      (error) => this.#fail(error),
    );
  }

  setCalorieGoal(calorieGoal: number | null): void {
    this.#run(setDoc(this.#profileRef(), { calorieGoal }, { merge: true }));
  }

  /** Marks today's workout as done now. Logging another set reopens it. */
  finishWorkout(): void {
    const workout = this.#state.workout;
    if (!workout) return;
    const finishedAt = Date.now();
    this.#run(setDoc(this.#workoutRef(), { finishedAt }, { merge: true }));
    this.#setLocalWorkout({ ...workout, finishedAt });
  }

  /** Creates a stock item when no ID is given. Returns its ID. The screen updates at once. */
  saveStockItem(fields: Omit<StockItem, 'id'>, id?: string): string {
    const ref = id ? doc(this.#stockRef(), id) : doc(this.#stockRef());
    this.#run(setDoc(ref, fields));
    const item = { id: ref.id, ...fields };
    this.#update({ stock: [...this.#state.stock.filter((s) => s.id !== ref.id), item] });
    return ref.id;
  }

  /**
   * Takes `amount` out of an item; an emptied item is removed. With `grams`, the linked food is
   * logged for today too. Returns whether the item is now used up.
   */
  useStock(item: StockItem, amount: number, grams: number | null): boolean {
    const left = Math.max(0, Math.round((item.amount - amount) * 10) / 10);
    const food = item.foodId ? this.#state.foods.find((f) => f.id === item.foodId) : undefined;
    if (food && grams !== null && grams > 0) this.logFood(food, grams);
    if (left === 0) {
      this.deleteStockItem(item.id);
      return true;
    }
    this.#run(updateDoc(doc(this.#stockRef(), item.id), { amount: left }));
    this.#update({ stock: this.#state.stock.map((s) => (s.id === item.id ? { ...s, amount: left } : s)) });
    return false;
  }

  /** Moving frozen food to the fridge to thaw starts a new use-by date. */
  moveStock(item: StockItem, place: StockItem['place'], useBy: string | null): void {
    this.#run(updateDoc(doc(this.#stockRef(), item.id), { place, useBy }));
    this.#update({ stock: this.#state.stock.map((s) => (s.id === item.id ? { ...s, place, useBy } : s)) });
  }

  deleteStockItem(id: string): void {
    this.#run(deleteDoc(doc(this.#stockRef(), id)));
    this.#update({ stock: this.#state.stock.filter((s) => s.id !== id) });
  }

  setWaterGoal(waterGoal: number): void {
    this.#run(setDoc(this.#profileRef(), { waterGoal }, { merge: true }));
  }

  /** Reads every document the user has, from the server or, offline, from this phone's copy. */
  async exportBackup(): Promise<Backup> {
    const db = getServices().db;
    const user = (name: string) => collection(db, 'users', this.#uid, name);
    const [profile, plan, foods, meals, days, exercises, workouts, stock] = await Promise.all([
      getDoc(this.#profileRef()),
      getDoc(this.#planRef()),
      getDocs(user('foods')),
      getDocs(user('meals')),
      getDocs(user('days')),
      getDocs(user('exercises')),
      getDocs(user('workouts')),
      getDocs(user('stock')),
    ]);
    const state = this.#state;
    return {
      app: 'forge',
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      profile: profile.exists() ? state.profile : null,
      split: null,
      plan: plan.exists() ? readPlan(plan.data()) : null,
      foods: foods.docs.map((food) => readFood(food.id, food.data())),
      meals: meals.docs.map((meal) => ({ id: meal.id, name: text(meal.data().name), items: readMealItems(meal.data().items) })),
      days: days.docs.map((day) => {
        const { entries, bodyWeightKg, water, creatine, measurements } = readDay(true, day.data());
        return {
          date: day.id,
          entries: entries.map((entry) => ({ id: entry.id, foodId: entry.foodId, name: entry.name, ...nutritionOf(entry), grams: entry.grams, at: entry.at })),
          proteinTarget: number(day.data().proteinTarget),
          bodyWeightKg,
          water,
          creatine,
          measurements,
        };
      }),
      exercises: exercises.docs.map((exercise) => readExercise(exercise.id, exercise.data())),
      stock: stock.docs.map((item) => readStock(item.id, item.data())),
      workouts: workouts.docs.map((workout) => {
        const data = workout.data();
        const { date, routineId, exercises: list, startedAt, finishedAt } = readWorkout(workout.id, data);
        return {
          date,
          startedAt,
          finishedAt,
          dayType: isDayType(data.dayType) ? data.dayType : null,
          routineId,
          routineName: text(data.routineName) || null,
          exercises: list,
        };
      }),
    };
  }

  /** Adds or updates everything in a checked backup. Nothing is deleted. */
  importBackup(backup: Backup): void {
    const db = getServices().db;
    const user = (name: string, id: string) => doc(db, 'users', this.#uid, name, id);
    const writes: [ReturnType<typeof doc>, Record<string, unknown>][] = [];
    if (backup.profile) writes.push([this.#profileRef(), { ...backup.profile }]);
    if (backup.split) writes.push([doc(db, 'users', this.#uid, 'settings', 'split'), { ...backup.split }]);
    if (backup.plan) writes.push([this.#planRef(), planFields(backup.plan)]);
    for (const { id, ...food } of backup.foods) writes.push([user('foods', id), food]);
    for (const { id, ...meal } of backup.meals) writes.push([user('meals', id), meal]);
    for (const { id, ...exercise } of backup.exercises) writes.push([user('exercises', id), exercise]);
    for (const { id, ...item } of backup.stock) writes.push([user('stock', id), item]);
    for (const { date, entries, ...day } of backup.days) {
      const map = Object.fromEntries(entries.map(({ id, ...entry }) => [id, entry]));
      writes.push([user('days', date), { ...day, entries: map }]);
    }
    for (const { date, dayType, routineId, routineName, exercises, startedAt, finishedAt } of backup.workouts) {
      const map = Object.fromEntries(exercises.map(({ exerciseId, ...entry }) => [exerciseId, entry]));
      const label = { ...(dayType ? { dayType } : {}), ...(routineName ? { routineId, routineName } : {}) };
      const times = { ...(startedAt !== null ? { startedAt } : {}), ...(finishedAt !== null ? { finishedAt } : {}) };
      writes.push([user('workouts', date), { date, ...label, ...times, exercises: map }]);
    }
    // Firestore allows at most 500 writes in one batch.
    for (let i = 0; i < writes.length; i += 450) {
      const batch = writeBatch(db);
      for (const [ref, data] of writes.slice(i, i + 450)) batch.set(ref, data, { merge: true });
      this.#run(batch.commit());
    }
  }

  setRestSeconds(restSeconds: number): void {
    this.#run(setDoc(this.#profileRef(), { restSeconds }, { merge: true }));
  }

  /** Runs another routine today (null for rest). Other days keep the weekly plan. */
  swapToday(routineId: string | null): void {
    this.#writeToday({ swapped: true, routineId });
    const routine = this.#state.plan?.routines.find((r) => r.id === routineId);
    const workout = this.#state.workout;
    if (workout && routine) {
      this.#run(setDoc(this.#workoutRef(), { routineId: routine.id, routineName: routine.name }, { merge: true }));
      this.#setLocalWorkout({ ...workout, routineId: routine.id, label: routine.name });
    }
  }

  /** Back to the weekly plan for today. */
  unswapToday(): void {
    this.#writeToday({ swapped: false, routineId: null });
  }

  /** Adds an exercise to today only. */
  addExtraToday(exerciseId: string): void {
    const extras = this.#state.extras;
    if (!extras.includes(exerciseId)) this.#writeToday({ extras: [...extras, exerciseId] });
  }

  removeExtraToday(exerciseId: string): void {
    this.#writeToday({ extras: this.#state.extras.filter((id) => id !== exerciseId) });
  }

  /** Creates the routine when its ID is new. */
  saveRoutine(routine: Routine): void {
    const routines = this.#state.plan?.routines ?? [];
    const index = routines.findIndex((r) => r.id === routine.id);
    const order = index >= 0 ? index : routines.length;
    const items = routine.items.slice(0, PLAN_LIMITS.items).map(({ exerciseId, sets, reps }) => ({ exerciseId, sets, reps }));
    this.#run(setDoc(this.#planRef(), { routines: { [routine.id]: { name: routine.name, order, items } } }, { merge: true }));
    this.#localPlan((plan) => ({
      ...plan,
      routines: index >= 0 ? plan.routines.map((r) => (r.id === routine.id ? { ...routine, items } : r)) : [...plan.routines, { ...routine, items }],
    }));
  }

  newRoutineId(): string {
    return `r-${doc(this.#exercisesRef()).id}`;
  }

  deleteRoutine(id: string): void {
    const plan = this.#state.plan;
    if (!plan) return;
    const week = plan.week.map((day) => (day === id ? null : day));
    this.#run(updateDoc(this.#planRef(), { [`routines.${id}`]: deleteField(), week }));
    this.#localPlan((p) => ({ ...p, routines: p.routines.filter((r) => r.id !== id), week }));
  }

  /** Monday is 0. */
  setWeekday(index: number, routineId: string | null): void {
    const plan = this.#state.plan;
    if (!plan) return;
    const week = plan.week.map((day, i) => (i === index ? routineId : day));
    this.#run(setDoc(this.#planRef(), { week }, { merge: true }));
    this.#localPlan((p) => ({ ...p, week }));
  }

  /** Logs a set for today. Returns the record it beats, if any. */
  addSet(exercise: Exercise, set: SetEntry): 'kg' | 'estimatedMax' | null {
    const record = recordFor(set, bestsFor(this.#state.workouts, exercise.id));
    const workout = this.#state.workout;
    const existing = workout?.exercises.find((entry) => entry.exerciseId === exercise.id);
    const order = existing?.order ?? workout?.exercises.length ?? 0;
    this.#writeSets(exercise.id, exercise.name, order, [...(existing?.sets ?? []), set]);
    return record;
  }

  updateSet(exerciseId: string, index: number, set: SetEntry): void {
    const existing = this.#state.workout?.exercises.find((entry) => entry.exerciseId === exerciseId);
    if (!existing) return;
    const sets = existing.sets.map((current, i) => (i === index ? set : current));
    this.#writeSets(exerciseId, existing.name, existing.order, sets);
  }

  removeSet(exerciseId: string, index: number): void {
    const workout = this.#state.workout;
    const existing = workout?.exercises.find((entry) => entry.exerciseId === exerciseId);
    if (!workout || !existing) return;
    const sets = existing.sets.filter((_, i) => i !== index);
    if (sets.length > 0) {
      this.#writeSets(exerciseId, existing.name, existing.order, sets);
    } else if (workout.exercises.length > 1) {
      this.#run(updateDoc(this.#workoutRef(), { [`exercises.${exerciseId}`]: deleteField() }));
      this.#setLocalWorkout({
        ...workout,
        exercises: workout.exercises.filter((entry) => entry.exerciseId !== exerciseId),
      });
    } else {
      // A day with no sets left is not a workout, so it must not count towards streaks later.
      this.#run(deleteDoc(this.#workoutRef()));
      this.#setLocalWorkout(null);
    }
  }

  /** Creates an exercise when no ID is given. Returns its ID. New ones show at once, so they can be added to a routine straight away. */
  saveExercise(fields: Omit<Exercise, 'id'>, id?: string): string {
    if (id) {
      this.#run(updateDoc(doc(this.#exercisesRef(), id), fields));
      return id;
    }
    const ref = doc(this.#exercisesRef());
    this.#run(setDoc(ref, fields));
    const exercises = [...this.#state.exercises, { id: ref.id, ...fields }].sort((a, b) => a.name.localeCompare(b.name));
    this.#update({ exercises });
    return ref.id;
  }

  clearError(): void {
    this.#update({ error: '' });
  }

  dispose(): void {
    clearInterval(this.#timer);
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.refreshDate);
    }
    this.#stopDay();
    this.#stopHistory?.();
    for (const stop of this.#stops) stop();
  }

  #profileRef() {
    return doc(getServices().db, 'users', this.#uid, 'settings', 'profile');
  }

  #foodsRef() {
    return collection(getServices().db, 'users', this.#uid, 'foods');
  }

  #mealsRef() {
    return collection(getServices().db, 'users', this.#uid, 'meals');
  }

  #planRef() {
    return doc(getServices().db, 'users', this.#uid, 'settings', 'plan');
  }

  #writeToday(change: Partial<Omit<PlanToday, 'date'>>): void {
    const today = this.#state.today;
    const current = this.#state.plan?.today?.date === today ? this.#state.plan.today : null;
    const next: PlanToday = {
      date: today,
      swapped: current?.swapped ?? false,
      routineId: current?.routineId ?? null,
      extras: current?.extras ?? [],
      ...change,
    };
    this.#run(setDoc(this.#planRef(), { today: next }, { merge: true }));
    this.#localPlan((plan) => ({ ...plan, today: next }));
  }

  /** Applies a plan change at once, so the screen does not wait for the database. */
  #localPlan(change: (plan: Plan) => Plan): void {
    if (this.#state.plan) this.#update({ plan: change(this.#state.plan) });
  }

  #stockRef() {
    return collection(getServices().db, 'users', this.#uid, 'stock');
  }

  #exercisesRef() {
    return collection(getServices().db, 'users', this.#uid, 'exercises');
  }

  #workoutsRef() {
    return collection(getServices().db, 'users', this.#uid, 'workouts');
  }

  #workoutRef() {
    return doc(this.#workoutsRef(), this.#state.today);
  }

  #writeSets(exerciseId: string, name: string, order: number, sets: SetEntry[]): void {
    const today = this.#state.today;
    const workout = this.#state.workout;
    const routine = this.#state.routine;
    const routineId = workout ? workout.routineId : (routine?.id ?? null);
    const label = workout?.label ?? routine?.name ?? 'Extra workout';
    const startedAt = workout?.startedAt ?? Date.now();
    const times = {
      ...(workout?.startedAt ? {} : { startedAt }),
      ...(workout?.finishedAt ? { finishedAt: deleteField() } : {}),
    };
    this.#run(
      setDoc(
        this.#workoutRef(),
        { date: today, routineId, routineName: label, ...times, exercises: { [exerciseId]: { name, order, sets } } },
        { merge: true },
      ),
    );
    const entry = { exerciseId, name, order, sets };
    const others = workout?.exercises.filter((e) => e.exerciseId !== exerciseId) ?? [];
    this.#setLocalWorkout({
      date: today,
      label,
      routineId,
      exercises: [...others, entry].sort((a, b) => a.order - b.order),
      startedAt,
      finishedAt: null,
    });
  }

  /** Applies a write to the state at once, so a quick second tap builds on the first. */
  #setLocalWorkout(workout: Workout | null): void {
    const today = this.#state.today;
    const rest = this.#state.workouts.filter((w) => w.date !== today);
    const workouts = workout ? [...rest, workout].sort((a, b) => a.date.localeCompare(b.date)) : rest;
    this.#update({ workouts });
  }

  #dayRef() {
    return doc(getServices().db, 'users', this.#uid, 'days', this.#state.today);
  }

  #targetField(): { proteinTarget?: number } {
    return this.#state.target === null ? {} : { proteinTarget: this.#state.target };
  }

  #watchDay(): void {
    this.#stopDay();
    this.#stopDay = onSnapshot(
      this.#dayRef(),
      { includeMetadataChanges: true },
      (snapshot) => {
        this.#track('day', snapshot.metadata.hasPendingWrites);
        const day = readDay(snapshot.exists(), snapshot.data());
        this.#loaded.add('day');
        this.#update({ day });
      },
      (error) => this.#fail(error),
    );
  }

  /** First sign-in ever: default settings and the starter foods, in one write. */
  #seed(): void {
    if (this.#seeded) return;
    this.#seeded = true;
    const batch = writeBatch(getServices().db);
    batch.set(this.#profileRef(), {
      proteinFactor: DEFAULT_FACTOR,
      weightKg: null,
      restSeconds: REST_SECONDS.default,
      waterGoal: WATER.goalDefault,
      calorieGoal: null,
    });
    for (const food of STARTER_FOODS) {
      batch.set(doc(this.#foodsRef(), starterFoodId(food.name)), {
        ...food,
        favorite: false,
        lastUsed: null,
      });
    }
    this.#run(batch.commit());
  }

  /**
   * First time the weekly plan is missing on the server: writes Amory's Hevy plan, adds the exercises
   * it needs, and links existing starter exercises to their photos. Waits until the server has
   * confirmed which exercises exist, so nothing the user changed is overwritten.
   */
  #seedPlan(): void {
    if (this.#seededPlan || !this.#planMissing || !this.#exercisesFromServer) return;
    this.#seededPlan = true;
    const batch = writeBatch(getServices().db);
    batch.set(this.#planRef(), planFields(HEVY_PLAN));
    for (const { id, ...fields } of SEED_EXERCISES) {
      const existing = this.#state.exercises.find((e) => e.id === id);
      if (!existing) batch.set(doc(this.#exercisesRef(), id), fields);
      else if (!existing.libraryId) batch.set(doc(this.#exercisesRef(), id), { libraryId: fields.libraryId }, { merge: true });
    }
    this.#run(batch.commit());
  }

  /**
   * Starter foods saved before calories or sodium were tracked get the typical values.
   * Only foods still under their starter name are touched, and only fields never set, so your edits stay.
   */
  #fillStarterMacros(docs: { id: string; data: () => Record<string, unknown> }[]): void {
    if (this.#filledStarters) return;
    this.#filledStarters = true;
    const batch = writeBatch(getServices().db);
    let count = 0;
    for (const food of STARTER_FOODS) {
      const stored = docs.find((d) => d.id === starterFoodId(food.name))?.data();
      if (!stored || stored.name !== food.name) continue;
      const keys = ['kcalPer100g', 'carbsPer100g', 'fatPer100g', 'sodiumPer100g'] as const;
      const missing = Object.fromEntries(keys.filter((key) => !(key in stored)).map((key) => [key, food[key]]));
      if (Object.keys(missing).length === 0) continue;
      batch.set(doc(this.#foodsRef(), starterFoodId(food.name)), missing, { merge: true });
      count += 1;
    }
    if (count > 0) this.#run(batch.commit());
  }

  #track(source: Source, pending: boolean): void {
    if (pending) this.#pending.add(source);
    else this.#pending.delete(source);
  }

  #update(patch: Partial<ForgeState>): void {
    const next = { ...this.#state, ...patch };
    next.ready = this.#loaded.size === SOURCES;
    next.syncing = this.#pending.size > 0;
    next.totals = totals(next.day.entries);
    next.eaten = next.totals.protein;
    next.target = next.profile?.weightKg
      ? proteinTarget(next.profile.weightKg, next.profile.proteinFactor)
      : null;
    next.remaining = next.target === null ? null : next.target - next.eaten;
    next.routine = next.plan ? routineOn(next.plan, next.today) : null;
    next.extras = next.plan?.today?.date === next.today ? next.plan.today.extras : [];
    next.workout = next.workouts.find((workout) => workout.date === next.today) ?? null;
    this.#state = next;
    this.#onChange(next);
  }

  #run(write: Promise<unknown>): void {
    write.catch((error: unknown) => this.#fail(error));
  }

  #fail(error: unknown): void {
    const refused = error instanceof FirebaseError && error.code === 'permission-denied';
    this.#update({
      error: refused
        ? 'The server refused a change. Reload Forge and check your last entry.'
        : 'Forge could not save or load your data. Reload and check your last entry.',
    });
  }
}

/** The plan as stored: routines keyed by ID so one can change without rewriting the others. */
function planFields(plan: Plan): Record<string, unknown> {
  return {
    routines: Object.fromEntries(plan.routines.map((r, order) => [r.id, { name: r.name, order, items: r.items }])),
    week: plan.week,
    today: plan.today,
  };
}

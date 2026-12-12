import { proteinGrams } from './protein';

/** Values per 100 g. Calories, carbs and fat are optional: null means the label value was never entered. */
export interface Nutrition {
  proteinPer100g: number;
  kcalPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
}

export const NUTRITION_LIMITS = {
  kcalPer100g: { min: 0, max: 900 },
  carbsPer100g: { min: 0, max: 100 },
  fatPer100g: { min: 0, max: 100 },
  calorieGoal: { min: 800, max: 6000 },
} as const;

export interface Totals {
  protein: number;
  kcal: number;
  carbs: number;
  fat: number;
  /** Entries counted in protein but missing a calorie value. */
  missing: number;
}

export function totals(entries: readonly (Partial<Nutrition> & { proteinPer100g: number; grams: number })[]): Totals {
  const sum: Totals = { protein: 0, kcal: 0, carbs: 0, fat: 0, missing: 0 };
  for (const entry of entries) {
    sum.protein += proteinGrams(entry.grams, entry.proteinPer100g);
    if (entry.kcalPer100g == null) sum.missing += 1;
    else sum.kcal += proteinGrams(entry.grams, entry.kcalPer100g);
    if (entry.carbsPer100g != null) sum.carbs += proteinGrams(entry.grams, entry.carbsPer100g);
    if (entry.fatPer100g != null) sum.fat += proteinGrams(entry.grams, entry.fatPer100g);
  }
  return sum;
}

/** Per-serving label values turned into per 100 g, one decimal. */
export function per100g(perServing: number, servingGrams: number): number {
  return Math.round((perServing / servingGrams) * 1000) / 10;
}

export const formatKcal = (kcal: number): string => Math.round(kcal).toLocaleString('en-US');

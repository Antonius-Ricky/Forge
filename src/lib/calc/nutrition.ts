import { proteinGrams } from './protein';

/** Values per 100 g. All but protein are optional: null means the label value was never entered. */
export interface Nutrition {
  proteinPer100g: number;
  kcalPer100g: number | null;
  carbsPer100g: number | null;
  fatPer100g: number | null;
  /** Milligrams, as Indonesian labels list natrium. */
  sodiumPer100g: number | null;
}

export const NUTRITION_LIMITS = {
  kcalPer100g: { min: 0, max: 900 },
  carbsPer100g: { min: 0, max: 100 },
  fatPer100g: { min: 0, max: 100 },
  // Pure salt is about 39,000 mg sodium per 100 g.
  sodiumPer100g: { min: 0, max: 40_000 },
  calorieGoal: { min: 800, max: 6000 },
} as const;

export interface Totals {
  protein: number;
  kcal: number;
  carbs: number;
  fat: number;
  /** Milligrams. */
  sodium: number;
  /** Entries counted in protein but missing a calorie value. */
  missing: number;
  /** Entries missing a sodium value, so the real total may be higher. */
  missingSodium: number;
}

export function totals(entries: readonly (Partial<Nutrition> & { proteinPer100g: number; grams: number })[]): Totals {
  const sum: Totals = { protein: 0, kcal: 0, carbs: 0, fat: 0, sodium: 0, missing: 0, missingSodium: 0 };
  for (const entry of entries) {
    sum.protein += proteinGrams(entry.grams, entry.proteinPer100g);
    if (entry.kcalPer100g == null) sum.missing += 1;
    else sum.kcal += proteinGrams(entry.grams, entry.kcalPer100g);
    if (entry.carbsPer100g != null) sum.carbs += proteinGrams(entry.grams, entry.carbsPer100g);
    if (entry.fatPer100g != null) sum.fat += proteinGrams(entry.grams, entry.fatPer100g);
    if (entry.sodiumPer100g == null) sum.missingSodium += 1;
    else sum.sodium += proteinGrams(entry.grams, entry.sodiumPer100g);
  }
  return sum;
}

/** Per-serving label values turned into per 100 g, one decimal. */
export function per100g(perServing: number, servingGrams: number): number {
  return Math.round((perServing / servingGrams) * 1000) / 10;
}

export const formatKcal = (kcal: number): string => Math.round(kcal).toLocaleString('en-US');

/**
 * Sodium guides. Daily: the WHO limit of 2,000 mg (5 g salt), also used by Indonesia's Ministry of Health.
 * Per food: the UK front-of-pack bands, high above 600 mg and low up to 120 mg per 100 g.
 */
export const SODIUM = { dailyMax: 2000, warnShare: 0.8, highPer100g: 600, lowPer100g: 120 } as const;

export type SodiumLevel = 'high' | 'medium' | 'low';

export function sodiumLevel(per100g: number): SodiumLevel {
  return per100g > SODIUM.highPer100g ? 'high' : per100g > SODIUM.lowPer100g ? 'medium' : 'low';
}

/** Where a day's sodium stands against the daily limit. */
export function sodiumDay(mg: number): 'over' | 'near' | 'ok' {
  return mg > SODIUM.dailyMax ? 'over' : mg >= SODIUM.dailyMax * SODIUM.warnShare ? 'near' : 'ok';
}

export const formatMg = (mg: number): string => `${Math.round(mg).toLocaleString('en-US')} mg`;

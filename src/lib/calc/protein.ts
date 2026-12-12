export const MIN_FACTOR = 1.4;
export const MAX_FACTOR = 2.0;
export const DEFAULT_FACTOR = 1.6;
export const MAX_PORTION_G = 400;

export function proteinGrams(grams: number, per100g: number): number {
  return (grams * per100g) / 100;
}

/** Labels that list protein per serving (common in Indonesia) converted to per 100 g. */
export function per100gFromServing(proteinPerServing: number, servingGrams: number): number {
  return Math.round((proteinPerServing / servingGrams) * 1000) / 10;
}

export function oneDecimal(value: number): string {
  return String(Math.round(value * 10) / 10);
}

export function totalProtein(entries: readonly { grams: number; proteinPer100g: number }[]): number {
  return entries.reduce((sum, entry) => sum + proteinGrams(entry.grams, entry.proteinPer100g), 0);
}

export function proteinTarget(weightKg: number, factor: number): number {
  const clamped = Math.min(MAX_FACTOR, Math.max(MIN_FACTOR, factor));
  return Math.round(weightKg * clamped);
}

export interface SuggestableFood {
  proteinPer100g: number;
  favorite: boolean;
}

export interface Suggestion<T> {
  food: T;
  grams: number;
}

/** Portions that would close the gap: favorites first, then the smallest portion. */
export function fillSuggestions<T extends SuggestableFood>(
  foods: readonly T[],
  remaining: number,
): Suggestion<T>[] {
  if (remaining <= 0) return [];
  return foods
    .filter((food) => food.proteinPer100g > 0)
    .map((food) => ({
      food,
      // The tolerance stops float error turning an exact 100 g into 101 g.
      grams: Math.ceil((remaining / food.proteinPer100g) * 100 - 1e-9),
    }))
    .filter((suggestion) => suggestion.grams <= MAX_PORTION_G)
    .sort((a, b) => Number(b.food.favorite) - Number(a.food.favorite) || a.grams - b.grams);
}

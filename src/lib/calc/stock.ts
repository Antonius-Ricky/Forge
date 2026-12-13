import { addDays } from './dates';
import { daysBetween } from './training';

export const PLACES = [
  { key: 'freezer', label: 'Freezer' },
  { key: 'fridge', label: 'Fridge' },
  { key: 'cupboard', label: 'Cupboard' },
] as const;
export type Place = (typeof PLACES)[number]['key'];

export const UNITS = [
  { key: 'portions', one: 'portion', many: 'portions' },
  { key: 'packs', one: 'pack', many: 'packs' },
  { key: 'pieces', one: 'piece', many: 'pieces' },
  { key: 'g', one: 'g', many: 'g' },
] as const;
export type Unit = (typeof UNITS)[number]['key'];

/** 'bought' is groceries: raw food from the shop, such as chicken breast, vegetables and eggs. */
export type StockKind = 'prep' | 'bought';

export const KIND_LABELS: Record<StockKind, string> = { prep: 'Meal prep', bought: 'Groceries' };

export interface Grocery {
  name: string;
  unit: Unit;
  place: Place;
  /** Grams in one piece, for food counted in pieces. */
  gramsEach?: number;
  /** Days it keeps in each place, from USDA FoodKeeper; a missing place is not advised. */
  keep: Partial<Record<Place, number>>;
}

/** Common groceries with typical keeping times (USDA FoodKeeper, rounded to the safe end). */
export const GROCERIES: readonly Grocery[] = [
  { name: 'Chicken breast, raw', unit: 'g', place: 'fridge', keep: { fridge: 2, freezer: 270 } },
  { name: 'Beef steak, raw', unit: 'g', place: 'fridge', keep: { fridge: 3, freezer: 180 } },
  { name: 'Minced beef, raw', unit: 'g', place: 'fridge', keep: { fridge: 2, freezer: 120 } },
  { name: 'Fish, raw', unit: 'g', place: 'fridge', keep: { fridge: 2, freezer: 90 } },
  { name: 'Prawns, raw', unit: 'g', place: 'freezer', keep: { fridge: 2, freezer: 180 } },
  { name: 'Eggs', unit: 'pieces', place: 'fridge', gramsEach: 50, keep: { fridge: 28 } },
  { name: 'Tofu', unit: 'g', place: 'fridge', keep: { fridge: 5, freezer: 150 } },
  { name: 'Vegetables', unit: 'g', place: 'fridge', keep: { fridge: 5, freezer: 240 } },
  { name: 'Leafy greens', unit: 'g', place: 'fridge', keep: { fridge: 4 } },
  { name: 'Rice, oats or pasta (dry)', unit: 'g', place: 'cupboard', keep: { cupboard: 365 } },
];

export const groceryNamed = (name: string): Grocery | null =>
  GROCERIES.find((g) => g.name.toLowerCase() === name.trim().toLowerCase()) ?? null;

export interface StockItem {
  id: string;
  name: string;
  kind: StockKind;
  place: Place;
  amount: number;
  unit: Unit;
  storedOn: string;
  useBy: string | null;
  /** One of your foods, so eating from stock can log it. */
  foodId: string | null;
  /** Grams in one portion or pack; not used for gram amounts. */
  gramsEach: number | null;
  /** A small JPEG as a data URL, synced with the item. */
  photo: string | null;
}

export const STOCK_LIMITS = {
  amount: { min: 0, max: 100_000 },
  gramsEach: { min: 1, max: 5000 },
  /** About a 500 px JPEG; Firestore documents must stay under 1 MB. */
  photoChars: 250_000,
} as const;

/** Only a base64 JPEG that Forge itself made is shown; anything else is ignored. */
export function isFoodPhoto(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length <= STOCK_LIMITS.photoChars &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
  );
}

export const isPlace = (value: unknown): value is Place => PLACES.some((p) => p.key === value);
export const isUnit = (value: unknown): value is Unit => UNITS.some((u) => u.key === value);

/** "3 portions", "1 pack", "450 g". */
export function amountLabel(amount: number, unit: Unit): string {
  const u = UNITS.find((x) => x.key === unit)!;
  const n = Math.round(amount * 10) / 10;
  return unit === 'g' ? `${n} g` : `${n} ${n === 1 ? u.one : u.many}`;
}

/**
 * Usual keeping times. Meal prep, from USDA advice: 3 to 4 days in the fridge, best within about 3 months
 * frozen. Groceries: the quick-pick times when the name matches one; otherwise follow the pack.
 */
export function usualUseBy(kind: StockKind, place: Place, storedOn: string, name = ''): string | null {
  if (kind === 'bought') {
    const days = groceryNamed(name)?.keep[place];
    return days ? addDays(storedOn, days) : null;
  }
  if (place === 'fridge') return addDays(storedOn, 4);
  if (place === 'freezer') return addDays(storedOn, 90);
  return null;
}

export type Freshness = 'past' | 'soon' | 'ok' | 'none';

/** Past the use-by date, within 2 days of it, fine, or no date set. */
export function freshness(item: Pick<StockItem, 'useBy'>, today: string): Freshness {
  if (!item.useBy) return 'none';
  const left = daysBetween(today, item.useBy);
  return left < 0 ? 'past' : left <= 2 ? 'soon' : 'ok';
}

export function useByLabel(useBy: string, today: string): string {
  const left = daysBetween(today, useBy);
  if (left < -1) return `use-by passed ${-left} days ago`;
  if (left === -1) return 'use-by was yesterday';
  if (left === 0) return 'use by today';
  if (left === 1) return 'use by tomorrow';
  return `use within ${left} days`;
}

/** Most urgent first: past use-by, then the nearest date, then items without a date, oldest first. */
export function sortStock<T extends Pick<StockItem, 'useBy' | 'storedOn' | 'name'>>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.useBy && b.useBy && a.useBy !== b.useBy) return a.useBy.localeCompare(b.useBy);
    if (a.useBy && !b.useBy) return -1;
    if (!a.useBy && b.useBy) return 1;
    return a.storedOn.localeCompare(b.storedOn) || a.name.localeCompare(b.name);
  });
}

/** Grams eaten when using `amount` of an item, or null when the weight is unknown. */
export function gramsFor(item: Pick<StockItem, 'unit' | 'gramsEach'>, amount: number): number | null {
  if (item.unit === 'g') return amount;
  return item.gramsEach ? Math.round(item.gramsEach * amount * 10) / 10 : null;
}

import { NUTRITION_LIMITS } from '../calc/nutrition';
import { LIMITS, type Range } from '../calc/validate';

/** Shop barcodes (EAN-8, UPC-A, EAN-13, GTIN-14): only digits, ending in a check digit. */
export function checkDigitOk(code: string): boolean {
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** A 12-digit UPC-A is the same product as the EAN-13 with a leading 0; Forge stores the 13-digit form. */
export function normalizeBarcode(code: string): string {
  return code.length === 12 ? `0${code}` : code;
}

export type BarcodeRead = { code: string } | { error: string };

/** Reads a typed or scanned barcode. Spaces and dashes are ignored. */
export function readBarcode(text: string): BarcodeRead {
  const digits = text.replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return { error: 'A barcode has only digits.' };
  if (![8, 12, 13, 14].includes(digits.length)) return { error: 'A barcode has 8, 12, 13 or 14 digits.' };
  if (!checkDigitOk(digits)) return { error: "The last digit doesn't match the others. Check for a typo." };
  return { code: normalizeBarcode(digits) };
}

export type Lookup =
  | {
      status: 'found';
      name: string | null;
      proteinPer100g: number | null;
      kcalPer100g: number | null;
      carbsPer100g: number | null;
      fatPer100g: number | null;
      sodiumPer100g: number | null;
    }
  | { status: 'missing' }
  | { status: 'offline' }
  | { status: 'failed' };

const OFF_PRODUCT = 'https://world.openfoodfacts.org/api/v2/product/';

/** Plain text of at most the name length, from an untrusted value. */
function cleanText(value: unknown): string {
  if (typeof value !== 'string') return '';
  // Control characters and runs of spaces come from messy database entries.
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

function readPer100g(value: unknown, range: Range): number | null {
  const number = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  if (typeof number !== 'number' || !Number.isFinite(number)) return null;
  if (number < range.min || number > range.max) return null;
  return Math.round(number * 10) / 10;
}

/** Like readPer100g but unrounded and divided by `divisor`, for small gram values such as sodium and salt. */
function readExact(value: unknown, range: Range, divisor: number): number | null {
  const number = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  if (typeof number !== 'number' || !Number.isFinite(number) || number < range.min || number > range.max) return null;
  return number / divisor;
}

/** Keeps only a name, protein, calories, carbs, fat and sodium per 100 g from an Open Food Facts answer; everything else is ignored. */
export function readProduct(json: unknown): Lookup {
  if (!json || typeof json !== 'object') return { status: 'failed' };
  const answer = json as Record<string, unknown>;
  const product = answer.product as Record<string, unknown> | undefined;
  if (answer.status !== 1 || !product || typeof product !== 'object') return { status: 'missing' };

  // Indonesian name first, then the main name, then English.
  let name = cleanText(product.product_name_id) || cleanText(product.product_name) || cleanText(product.product_name_en);
  const brand = cleanText(product.brands).split(',')[0].trim();
  const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  if (name && brand && !letters(name).includes(letters(brand))) {
    const both = `${name} (${brand})`;
    if (both.length <= LIMITS.nameLength) name = both;
  }
  name = name.slice(0, LIMITS.nameLength).trim();

  const raw = product.nutriments;
  const n = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  // Some products list energy only in kJ.
  const kj = readPer100g(n['energy-kj_100g'], { min: 0, max: NUTRITION_LIMITS.kcalPer100g.max * 4.184 });
  // Open Food Facts gives sodium and salt in grams; salt is sodium × 2.5.
  const gramsMax = { min: 0, max: NUTRITION_LIMITS.sodiumPer100g.max / 1000 };
  const sodiumG = readExact(n.sodium_100g, gramsMax, 1) ?? readExact(n.salt_100g, { min: 0, max: 100 }, 2.5);
  return {
    status: 'found',
    name: name || null,
    proteinPer100g: readPer100g(n.proteins_100g, LIMITS.proteinPer100g),
    kcalPer100g: readPer100g(n['energy-kcal_100g'], NUTRITION_LIMITS.kcalPer100g) ?? (kj === null ? null : Math.round(kj / 4.184)),
    carbsPer100g: readPer100g(n.carbohydrates_100g, NUTRITION_LIMITS.carbsPer100g),
    fatPer100g: readPer100g(n.fat_100g, NUTRITION_LIMITS.fatPer100g),
    sodiumPer100g: sodiumG === null ? null : Math.round(sodiumG * 1000),
  };
}

/** Asks Open Food Facts for one product. Sends only the barcode: no cookies, no referrer. */
export async function lookupBarcode(code: string, timeoutMs = 8000): Promise<Lookup> {
  if (!/^\d{8,14}$/.test(code)) return { status: 'failed' };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { status: 'offline' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${OFF_PRODUCT}${code}.json?fields=product_name_id,product_name,product_name_en,brands,nutriments`, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal: controller.signal,
    });
    if (response.status === 404) return { status: 'missing' };
    if (!response.ok) return { status: 'failed' };
    return readProduct(await response.json());
  } catch {
    return typeof navigator !== 'undefined' && navigator.onLine === false ? { status: 'offline' } : { status: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

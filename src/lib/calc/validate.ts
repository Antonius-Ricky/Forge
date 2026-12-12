export interface Range {
  min: number;
  max: number;
}

export const LIMITS = {
  nameLength: 60,
  proteinPer100g: { min: 0, max: 100 },
  grams: { min: 1, max: 2000 },
  weightKg: { min: 25, max: 300 },
  setKg: { min: 0, max: 500 },
  reps: { min: 1, max: 100 },
  stepKg: { min: 0.25, max: 20 },
} as const;

export const REST_SECONDS = { min: 30, max: 300, step: 15, default: 120 } as const;

/** Like readNumber, but whole numbers only. */
export function readWhole(text: string, range: Range): number | null {
  const value = readNumber(text, range);
  return value !== null && Number.isInteger(value) ? value : null;
}

/** Reads a typed number, accepting a comma as the decimal mark. Null when empty, invalid or out of range. */
export function readNumber(text: string, range: Range): number | null {
  const cleaned = text.trim().replace(',', '.');
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value >= range.min && value <= range.max ? value : null;
}

/** Trims and collapses spaces. Null when empty or too long. */
export function readName(text: string): string | null {
  const name = text.trim().replace(/\s+/g, ' ');
  return name.length > 0 && name.length <= LIMITS.nameLength ? name : null;
}

import { describe, expect, it } from 'vitest';
import { LIMITS, readName, readNumber, readWhole } from './validate';

describe('readNumber', () => {
  it('reads whole numbers, decimals and comma decimals', () => {
    expect(readNumber('150', LIMITS.grams)).toBe(150);
    expect(readNumber(' 78.4 ', LIMITS.weightKg)).toBe(78.4);
    expect(readNumber('78,4', LIMITS.weightKg)).toBe(78.4);
    expect(readNumber('.5', LIMITS.proteinPer100g)).toBe(0.5);
  });

  it('rejects empty, text, negatives and out-of-range values', () => {
    expect(readNumber('', LIMITS.grams)).toBeNull();
    expect(readNumber('abc', LIMITS.grams)).toBeNull();
    expect(readNumber('-5', LIMITS.grams)).toBeNull();
    expect(readNumber('1e3', LIMITS.grams)).toBeNull();
    expect(readNumber('0', LIMITS.grams)).toBeNull();
    expect(readNumber('2001', LIMITS.grams)).toBeNull();
    expect(readNumber('101', LIMITS.proteinPer100g)).toBeNull();
  });
});

describe('readWhole', () => {
  it('accepts whole reps only', () => {
    expect(readWhole('8', LIMITS.reps)).toBe(8);
    expect(readWhole('8.5', LIMITS.reps)).toBeNull();
    expect(readWhole('0', LIMITS.reps)).toBeNull();
  });
});

describe('readName', () => {
  it('trims and collapses spaces', () => {
    expect(readName('  Kenkey   ball ')).toBe('Kenkey ball');
  });

  it('rejects empty and over-long names', () => {
    expect(readName('   ')).toBeNull();
    expect(readName('x'.repeat(61))).toBeNull();
  });
});

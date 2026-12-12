import { describe, expect, it } from 'vitest';
import { fillSuggestions, oneDecimal, per100gFromServing, proteinGrams, proteinTarget, totalProtein } from './protein';

describe('totalProtein and oneDecimal', () => {
  it('adds up entries and rounds for display', () => {
    const entries = [
      { grams: 150, proteinPer100g: 31 },
      { grams: 2 * 50, proteinPer100g: 12.6 },
    ];
    expect(totalProtein(entries)).toBeCloseTo(59.1);
    expect(oneDecimal(59.0999)).toBe('59.1');
    expect(oneDecimal(46)).toBe('46');
    expect(totalProtein([])).toBe(0);
  });
});

describe('proteinGrams', () => {
  it('scales protein per 100 g by the portion', () => {
    expect(proteinGrams(150, 31)).toBeCloseTo(46.5);
    expect(proteinGrams(0, 31)).toBe(0);
  });
});

describe('proteinTarget', () => {
  it('multiplies body weight by the factor', () => {
    expect(proteinTarget(75, 1.6)).toBe(120);
  });

  it('keeps the factor between 1.4 and 2.0', () => {
    expect(proteinTarget(80, 1)).toBe(112);
    expect(proteinTarget(80, 3)).toBe(160);
  });
});

describe('fillSuggestions', () => {
  const chicken = { name: 'chicken', proteinPer100g: 31, favorite: false };
  const egg = { name: 'egg', proteinPer100g: 13, favorite: true };
  const rice = { name: 'rice', proteinPer100g: 2.7, favorite: false };

  it('puts favorites first and drops portions over 400 g', () => {
    const result = fillSuggestions([chicken, rice, egg], 31);
    expect(result.map((s) => [s.food.name, s.grams])).toEqual([
      ['egg', 239],
      ['chicken', 100],
    ]);
  });

  it('suggests nothing once the target is met', () => {
    expect(fillSuggestions([chicken], 0)).toEqual([]);
    expect(fillSuggestions([chicken], -5)).toEqual([]);
  });
});

describe('per100gFromServing', () => {
  it('turns a per-serving label into per 100 g', () => {
    // An Indonesian label: takaran saji 40 g, protein 5 g.
    expect(per100gFromServing(5, 40)).toBe(12.5);
    expect(per100gFromServing(3, 34)).toBe(8.8);
  });
});

import { describe, expect, it } from 'vitest';
import { formatKcal, formatMg, per100g, sodiumDay, sodiumLevel, totals } from './nutrition';

describe('totals', () => {
  it('adds protein, calories, carbs and fat by grams eaten', () => {
    const sum = totals([
      { grams: 200, proteinPer100g: 31, kcalPer100g: 165, carbsPer100g: 0, fatPer100g: 3.6, sodiumPer100g: 74 },
      { grams: 150, proteinPer100g: 2.7, kcalPer100g: 130, carbsPer100g: 28, fatPer100g: 0.3, sodiumPer100g: null },
    ]);
    expect(sum.protein).toBeCloseTo(66.05);
    expect(sum.kcal).toBeCloseTo(525);
    expect(sum.carbs).toBeCloseTo(42);
    expect(sum.fat).toBeCloseTo(7.65);
    expect(sum.missing).toBe(0);
    expect(sum.sodium).toBeCloseTo(148);
    expect(sum.missingSodium).toBe(1);
  });

  it('counts entries without a calorie value instead of guessing', () => {
    const sum = totals([
      { grams: 100, proteinPer100g: 10, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null },
      { grams: 100, proteinPer100g: 10 },
    ]);
    expect(sum).toEqual({ protein: 20, kcal: 0, carbs: 0, fat: 0, sodium: 0, missing: 2, missingSodium: 2 });
  });
});

it('turns label servings into per 100 g and formats calories', () => {
  expect(per100g(9, 40)).toBe(22.5);
  expect(formatKcal(1834.6)).toBe('1,835');
});

it('bands sodium per food and per day', () => {
  expect([sodiumLevel(1165), sodiumLevel(600), sodiumLevel(121), sodiumLevel(120), sodiumLevel(0)]).toEqual(['high', 'medium', 'medium', 'low', 'low']);
  expect([sodiumDay(2001), sodiumDay(2000), sodiumDay(1600), sodiumDay(1599)]).toEqual(['over', 'near', 'near', 'ok']);
  expect(formatMg(1164.7)).toBe('1,165 mg');
});

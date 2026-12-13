import { describe, expect, it } from 'vitest';
import { amountLabel, freshness, GROCERIES, gramsFor, groceryNamed, isFoodPhoto, sortStock, useByLabel, usualUseBy } from './stock';

describe('stock', () => {
  it('labels amounts in portions, packs and grams', () => {
    expect([amountLabel(1, 'portions'), amountLabel(3, 'portions'), amountLabel(1, 'packs'), amountLabel(450, 'g')]).toEqual([
      '1 portion',
      '3 portions',
      '1 pack',
      '450 g',
    ]);
  });

  it('suggests the usual use-by for meal prep only', () => {
    expect(usualUseBy('prep', 'fridge', '2026-12-13')).toBe('2026-12-17');
    expect(usualUseBy('prep', 'freezer', '2026-12-13')).toBe('2027-03-13');
    expect(usualUseBy('prep', 'cupboard', '2026-12-13')).toBeNull();
    expect(usualUseBy('bought', 'fridge', '2026-12-13')).toBeNull();
  });

  it('suggests keeping times for common groceries by name, and none where they are not advised', () => {
    expect(usualUseBy('bought', 'fridge', '2026-12-13', 'Chicken breast, raw')).toBe('2026-12-15');
    expect(usualUseBy('bought', 'freezer', '2026-12-13', 'chicken breast, raw ')).toBe('2027-09-09');
    expect(usualUseBy('bought', 'fridge', '2026-12-13', 'Eggs')).toBe('2027-01-10');
    expect(usualUseBy('bought', 'freezer', '2026-12-13', 'Eggs')).toBeNull();
    expect(usualUseBy('bought', 'fridge', '2026-12-13', 'Durian')).toBeNull();
    expect(groceryNamed('Eggs')).toMatchObject({ unit: 'pieces', gramsEach: 50 });
    expect(amountLabel(12, 'pieces')).toBe('12 pieces');
    for (const g of GROCERIES) expect(g.keep[g.place]).toBeGreaterThan(0);
  });

  it('flags food past or within 2 days of its use-by date', () => {
    const today = '2026-12-13';
    expect([freshness({ useBy: '2026-12-12' }, today), freshness({ useBy: '2026-12-15' }, today), freshness({ useBy: '2026-12-16' }, today), freshness({ useBy: null }, today)]).toEqual(['past', 'soon', 'ok', 'none']);
    expect([useByLabel('2026-12-10', today), useByLabel('2026-12-12', today), useByLabel('2026-12-13', today), useByLabel('2026-12-14', today), useByLabel('2026-12-20', today)]).toEqual([
      'use-by passed 3 days ago',
      'use-by was yesterday',
      'use by today',
      'use by tomorrow',
      'use within 7 days',
    ]);
  });

  it('sorts the most urgent first, then undated food oldest first', () => {
    const items = [
      { name: 'B', storedOn: '2026-12-01', useBy: null },
      { name: 'A', storedOn: '2026-11-01', useBy: null },
      { name: 'C', storedOn: '2026-12-10', useBy: '2026-12-20' },
      { name: 'D', storedOn: '2026-12-11', useBy: '2026-12-12' },
    ];
    expect(sortStock(items).map((i) => i.name)).toEqual(['D', 'C', 'A', 'B']);
  });

  it('works out grams eaten, and accepts only JPEG data the app made', () => {
    expect(gramsFor({ unit: 'portions', gramsEach: 350 }, 2)).toBe(700);
    expect(gramsFor({ unit: 'g', gramsEach: null }, 150)).toBe(150);
    expect(gramsFor({ unit: 'packs', gramsEach: null }, 1)).toBeNull();
    expect(isFoodPhoto('data:image/jpeg;base64,/9j/4AAQ+/=')).toBe(true);
    expect(isFoodPhoto('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isFoodPhoto('https://example.com/x.jpg')).toBe(false);
    expect(isFoodPhoto(`data:image/jpeg;base64,${'A'.repeat(300_000)}`)).toBe(false);
  });
});

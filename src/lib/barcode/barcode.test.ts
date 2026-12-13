import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkDigitOk, lookupBarcode, readBarcode, readProduct } from './barcode';

describe('readBarcode', () => {
  it('accepts real EAN-13, EAN-8 and UPC-A codes, ignoring spaces and dashes', () => {
    expect(readBarcode('5000112637922')).toEqual({ code: '5000112637922' });
    expect(readBarcode('9638 5074')).toEqual({ code: '96385074' });
    // UPC-A is stored as its 13-digit EAN form, so both scans find the same food.
    expect(readBarcode('0-36000-29145-2')).toEqual({ code: '0036000291452' });
  });

  it('explains what is wrong with a typed code', () => {
    expect(readBarcode('5000112637923')).toEqual({ error: "The last digit doesn't match the others. Check for a typo." });
    expect(readBarcode('12345')).toEqual({ error: 'A barcode has 8, 12, 13 or 14 digits.' });
    expect(readBarcode('50001126379x2')).toEqual({ error: 'A barcode has only digits.' });
  });

  it('checks the final digit', () => {
    expect(checkDigitOk('036000291452')).toBe(true);
    expect(checkDigitOk('036000291453')).toBe(false);
  });
});

describe('readProduct', () => {
  it('keeps the name, first brand and protein, and nothing else', () => {
    const lookup = readProduct({
      status: 1,
      product: { product_name: '  Greek   yogurt ', brands: 'Fage, Total', nutriments: { proteins_100g: 10.27, energy: 400 }, image_url: 'x' },
    });
    expect(lookup).toEqual({ status: 'found', name: 'Greek yogurt (Fage)', proteinPer100g: 10.3, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null });
  });

  it('skips the brand when the name already has it, spelled with other punctuation', () => {
    const lookup = readProduct({ status: 1, product: { product_name: 'Coca Cola', brands: 'Coca-Cola', nutriments: { proteins_100g: 0 } } });
    expect(lookup).toEqual({ status: 'found', name: 'Coca Cola', proteinPer100g: 0, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null });
  });

  it('prefers the Indonesian name when there is one', () => {
    const lookup = readProduct({ status: 1, product: { product_name: 'INDOMILK сгущёнка', product_name_id: 'Indomilk Susu Kental Manis', brands: 'Indomilk' } });
    expect(lookup).toMatchObject({ name: 'Indomilk Susu Kental Manis' });
  });

  it('treats markup as plain text and cuts long names to 60 characters', () => {
    const lookup = readProduct({ status: 1, product: { product_name: `<img src=x onerror=alert(1)>${'a'.repeat(80)}` } });
    expect(lookup).toMatchObject({ status: 'found', proteinPer100g: null });
    if (lookup.status === 'found') {
      expect(lookup.name).toHaveLength(60);
      expect(lookup.name?.startsWith('<img src=x onerror=alert(1)>')).toBe(true);
    }
  });

  it('drops protein values that cannot be right, and reads numbers sent as text', () => {
    expect(readProduct({ status: 1, product: { product_name: 'Odd', nutriments: { proteins_100g: 250 } } })).toMatchObject({ proteinPer100g: null });
    expect(readProduct({ status: 1, product: { product_name: 'Odd', nutriments: { proteins_100g: '7,5' } } })).toMatchObject({ proteinPer100g: 7.5 });
  });

  it('reads calories, carbs and fat, falling back from kJ to kcal and dropping impossible values', () => {
    const full = readProduct({
      status: 1,
      product: { product_name: 'Oat bar', nutriments: { proteins_100g: 8, 'energy-kcal_100g': 412.4, carbohydrates_100g: '61,2', fat_100g: 14 } },
    });
    expect(full).toMatchObject({ kcalPer100g: 412.4, carbsPer100g: 61.2, fatPer100g: 14 });
    const kjOnly = readProduct({ status: 1, product: { product_name: 'Milk', nutriments: { 'energy-kj_100g': 268 } } });
    expect(kjOnly).toMatchObject({ kcalPer100g: 64 });
    const odd = readProduct({ status: 1, product: { product_name: 'Odd', nutriments: { 'energy-kcal_100g': 5000, fat_100g: 140 } } });
    expect(odd).toMatchObject({ kcalPer100g: null, fatPer100g: null });
  });

  it('reads sodium in mg from grams, or from salt when sodium is missing', () => {
    const indomie = readProduct({ status: 1, product: { product_name: 'Mi goreng', nutriments: { sodium_100g: 1.1647, salt_100g: 2.91 } } });
    expect(indomie).toMatchObject({ sodiumPer100g: 1165 });
    const saltOnly = readProduct({ status: 1, product: { product_name: 'Kecap', nutriments: { salt_100g: '14,5' } } });
    expect(saltOnly).toMatchObject({ sodiumPer100g: 5800 });
    const odd = readProduct({ status: 1, product: { product_name: 'Odd', nutriments: { sodium_100g: 60 } } });
    expect(odd).toMatchObject({ sodiumPer100g: null });
  });

  it('reports unknown products and broken answers', () => {
    expect(readProduct({ status: 0, status_verbose: 'product not found' })).toEqual({ status: 'missing' });
    expect(readProduct('nope')).toEqual({ status: 'failed' });
    expect(readProduct({ status: 1, product: {} })).toEqual({ status: 'found', name: null, proteinPer100g: null, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null });
  });
});

describe('lookupBarcode', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks only for the fields it needs, without cookies or referrer', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ status: 1, product: { product_name: 'Skyr', nutriments: { proteins_100g: 11 } } })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await lookupBarcode('5000112637922')).toEqual({ status: 'found', name: 'Skyr', proteinPer100g: 11, kcalPer100g: null, carbsPer100g: null, fatPer100g: null, sodiumPer100g: null });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://world.openfoodfacts.org/api/v2/product/5000112637922.json?fields=product_name_id,product_name,product_name_en,brands,nutriments');
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
  });

  it('turns a 404 into missing and a network error into failed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
    expect(await lookupBarcode('5000112637922')).toEqual({ status: 'missing' });
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    expect(await lookupBarcode('5000112637922')).toEqual({ status: 'failed' });
  });

  it('never builds a URL from anything but digits', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await lookupBarcode('../../x')).toEqual({ status: 'failed' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

import { describe, expect, it } from 'vitest';
import { fitWithin, hasExif, photoFileName } from './photos';

describe('fitWithin', () => {
  it('shrinks the long side to the limit and keeps the shape', () => {
    expect(fitWithin(4032, 3024, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3024, 4032, 400)).toEqual({ width: 300, height: 400 });
  });

  it('never enlarges a small photo', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
  });
});

describe('hasExif', () => {
  const jpeg = (...segments: number[][]) => new Uint8Array([0xff, 0xd8, ...segments.flat()]);
  const segment = (marker: number, body: number[]) => [0xff, marker, 0, body.length + 2, ...body];
  const exif = [...'Exif'].map((c) => c.charCodeAt(0)).concat([0, 0, 1, 2]);

  it('finds an EXIF block after other headers', () => {
    expect(hasExif(jpeg(segment(0xe0, [1, 2, 3]), segment(0xe1, exif), segment(0xda, [0])))).toBe(true);
  });

  it('reports a clean JPEG, and ignores files that are not JPEG', () => {
    expect(hasExif(jpeg(segment(0xe0, [1, 2, 3]), segment(0xda, exif)))).toBe(false);
    expect(hasExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
  });
});

describe('photoFileName', () => {
  it('names copies by date and pose', () => {
    expect(photoFileName({ date: '2026-12-12', pose: 'front' })).toBe('forge-2026-12-12-front.jpg');
    expect(photoFileName({ date: '2026-12-12', pose: 'side' }, 1)).toBe('forge-2026-12-12-side-2.jpg');
  });
});

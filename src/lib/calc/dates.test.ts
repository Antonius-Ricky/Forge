import { describe, expect, it } from 'vitest';
import { addDays, dateFromKey, localDateKey } from './dates';

describe('localDateKey', () => {
  it('pads month and day', () => {
    expect(localDateKey(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('uses the local date late at night', () => {
    expect(localDateKey(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });

  it('round-trips through dateFromKey', () => {
    expect(localDateKey(dateFromKey('2026-02-28'))).toBe('2026-02-28');
  });
});

describe('addDays', () => {
  it('crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

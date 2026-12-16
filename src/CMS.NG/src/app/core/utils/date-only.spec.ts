import { toDate, toIso } from './date-only';

describe('date-only helpers', () => {
  it('round-trips an ISO date without timezone drift', () => {
    expect(toIso(toDate('2026-03-01'))).toBe('2026-03-01');
    expect(toIso(toDate('2026-12-31'))).toBe('2026-12-31');
  });

  it('maps null/empty to null', () => {
    expect(toDate(null)).toBeNull();
    expect(toDate('')).toBeNull();
    expect(toIso(null)).toBeNull();
  });
});

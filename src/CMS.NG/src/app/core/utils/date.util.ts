/**
 * Date helpers for DateOnly fields (API sends and receives 'yyyy-MM-dd').
 * Always use local date components: toISOString() converts to UTC first and shifts the day for UTC+8 users.
 */

/** Date → 'yyyy-MM-dd' using local components. */
export function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 'yyyy-MM-dd' → local Date at midnight. */
export function parseIso(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Add whole years, keeping the local date. */
export function addYears(d: Date, years: number): Date {
  const result = new Date(d);
  result.setFullYear(result.getFullYear() + years);
  return result;
}

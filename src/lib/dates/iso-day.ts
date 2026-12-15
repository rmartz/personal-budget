/**
 * `YYYY-MM-DD` days (the value of an `<input type="date">`) and `YYYY-MM`
 * months. A day has no timezone, so each formatter and parser says which
 * calendar it reads or writes: the user's local one, or UTC.
 */

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0");
}

/** The local calendar day of `date`, as `YYYY-MM-DD`. */
export function formatLocalIsoDay(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/** The local calendar month of `date`, as `YYYY-MM`. */
export function formatLocalIsoMonth(date: Date): string {
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}`;
}

/** The UTC calendar day of `date`, as `YYYY-MM-DD`. */
export function formatUtcIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Local midnight at the start of a `YYYY-MM-DD` day (an Invalid Date if it isn't one). */
export function parseLocalIsoDay(day: string): Date {
  return new Date(`${day}T00:00:00`);
}

/** UTC midnight at the start of a `YYYY-MM-DD` day (an Invalid Date if it isn't one). */
export function parseUtcIsoDay(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

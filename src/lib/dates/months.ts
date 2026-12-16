/**
 * `YYYY-MM` months, such as a reconciliation's month. A month has no
 * timezone, so each function says which calendar it reads: the user's local
 * one, or UTC.
 */

/** The local calendar month `date` falls in, as `YYYY-MM`. */
export function formatLocalIsoMonth(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

// A `YYYY-MM` month is read as UTC midnight on its 1st and formatted in UTC,
// so the result never depends on the reader's zone.
const longMonthFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

/** A `YYYY-MM` month written out in full, such as "November 2026". */
export function formatIsoMonthLong(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return longMonthFormatter.format(
    Date.UTC(year ?? 0, (monthNumber ?? 1) - 1, 1),
  );
}

import { formatIsoMonthLong, formatLocalIsoMonth } from "@/lib/dates";

/** Returns the local calendar month of `now` as `YYYY-MM`. */
export function currentReconciliationMonth(now: Date = new Date()): string {
  return formatLocalIsoMonth(now);
}

/** Moves a `YYYY-MM` month by `delta` months, across year boundaries. */
export function shiftReconciliationMonth(month: string, delta: number): string {
  const [year, monthNumber] = month.split("-").map(Number);
  return formatLocalIsoMonth(
    new Date(year ?? 0, (monthNumber ?? 1) - 1 + delta, 1),
  );
}

/** Writes a `YYYY-MM` month out in full, such as "November 2026". */
export function formatReconciliationMonth(month: string): string {
  return formatIsoMonthLong(month);
}

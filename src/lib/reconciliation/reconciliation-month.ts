import { monthBounds } from "./ledger-month-figures";

/** Whether `value` is a calendar month as `YYYY-MM`, e.g. `"2026-12"`. */
export function isReconciliationMonth(value: string): boolean {
  return monthBounds(value) !== undefined;
}

/** Returns the local calendar month of `now` as `YYYY-MM`. */
export function currentReconciliationMonth(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${String(now.getFullYear())}-${month}`;
}

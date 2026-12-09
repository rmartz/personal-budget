/** A calendar month as `YYYY-MM`, e.g. `"2026-12"`. */
export type ReconciliationMonth = string;

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isReconciliationMonth(value: string): boolean {
  return MONTH_PATTERN.test(value);
}

/** Returns the local calendar month of `now` as `YYYY-MM`. */
export function currentReconciliationMonth(
  now: Date = new Date(),
): ReconciliationMonth {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${String(now.getFullYear())}-${month}`;
}

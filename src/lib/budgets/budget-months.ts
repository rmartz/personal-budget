/**
 * In cents by budget id, then by the month (`YYYY-MM`) the money is for:
 * what each budget has collected in a replay.
 */
export type BudgetMonthCollections = Map<string, Map<string, number>>;

export function centsFor(
  months: BudgetMonthCollections,
  goalId: string,
  month: string,
): number {
  return months.get(goalId)?.get(month) ?? 0;
}

/** Sets what a budget collected for `month`, leaving out one with nothing. */
export function replaceCents(
  months: BudgetMonthCollections,
  goalId: string,
  month: string,
  cents: number,
) {
  if (cents > 0) setCents(months, goalId, month, cents);
  else months.get(goalId)?.delete(month);
}

export function setCents(
  months: BudgetMonthCollections,
  goalId: string,
  month: string,
  cents: number,
) {
  const byMonth = months.get(goalId) ?? new Map<string, number>();
  byMonth.set(month, cents);
  months.set(goalId, byMonth);
}

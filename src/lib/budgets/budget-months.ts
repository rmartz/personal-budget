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

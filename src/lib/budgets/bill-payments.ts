/**
 * A Bill's payments as the ledger replay reads them: only those already made,
 * each with the due day it is for (#1321).
 */
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/** One payment of a Bill: the due day it is for, and when it was paid. */
export interface PaidDueDay {
  cents: number;
  date: CalendarDay;
  dueOn: CalendarDay;
}

/** The payments of a Bill that has made none, one list for `monthNeed`. */
export const NO_PAYMENTS: readonly PaidDueDay[] = [];

/** Each Bill's payments among `transactions`, by the Bill's id. */
export function paidDueDays(
  transactions: readonly BudgetLedgerTransaction[],
): Map<string, PaidDueDay[]> {
  const paid = new Map<string, PaidDueDay[]>();
  for (const { amount, billDueOn, date, goalId } of transactions) {
    if (billDueOn === undefined || goalId === undefined) continue;
    const own = paid.get(goalId) ?? [];
    own.push({ cents: dollarsToWholeCents(amount), date, dueOn: billDueOn });
    paid.set(goalId, own);
  }
  return paid;
}

// By list, the payments each month's need reads: those made in it, and those
// for its due days or the month before's. A list is never changed once built.
const BY_MONTH = new WeakMap<
  readonly PaidDueDay[],
  ReadonlyMap<string, readonly PaidDueDay[]>
>();

/** The payments among `paid` that the need of `month` reads (`monthNeed`). */
export function paymentsFor(
  paid: readonly PaidDueDay[],
  month: string,
): readonly PaidDueDay[] {
  const known = BY_MONTH.get(paid);
  if (known !== undefined) return known.get(month) ?? NO_PAYMENTS;
  const byMonth = new Map<string, PaidDueDay[]>();
  for (const payment of paid) {
    const dueIn = calendarDayMonth(payment.dueOn);
    for (const each of new Set([
      calendarDayMonth(payment.date),
      dueIn,
      shiftIsoMonth(dueIn, 1),
    ]))
      byMonth.set(each, [...(byMonth.get(each) ?? []), payment]);
  }
  BY_MONTH.set(paid, byMonth);
  return byMonth.get(month) ?? NO_PAYMENTS;
}

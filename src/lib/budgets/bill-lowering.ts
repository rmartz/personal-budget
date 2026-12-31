/**
 * What a lowered Bill gives back (#1376): everything beyond what the same
 * Bill would need if it had always had the new amount.
 */
import type { CollectedCents } from "@/lib/budgets/budget-allowance";
import { centsFor, replaceCents } from "@/lib/budgets/budget-months";
import {
  cadenceAllowance,
  heldOnceLowered,
} from "@/lib/budgets/cadence-allowance";
import { type CalendarDay, calendarDayMonth, shiftIsoMonth } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";

/**
 * Lowers a Bill on `date`, whose spending that day already counts. Its need is
 * what it would have held as the month began (`heldOnceLowered`) and both
 * months' allowances from there. `release` takes off what it has beyond that
 * and hasn't spent. The rest is booked in that order, so a later raise or
 * deposit starts from what it really holds (#1358).
 */
export function lowerBill(
  collected: CollectedCents,
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  { funded, spent }: GoalBalances,
  release: (goalId: string, cents: number) => void,
) {
  const { held, paid } = collected.bills;
  const month = calendarDayMonth(date);
  const nextMonth = shiftIsoMonth(month, 1);
  const kept = heldOnceLowered(
    goal,
    date,
    paid.get(goal.id) ?? [],
    held.get(goal.id) ?? 0,
  );
  const allowance = cadenceAllowance(
    collected.cadence,
    goal,
    date,
    paid.get(goal.id) ?? [],
    kept,
  );
  if (allowance === undefined) return;
  const fundedCents = funded.get(goal.id) ?? 0;
  const spentBefore = collected.spentAtMonthStart.get(goal.id) ?? 0;
  const hasNow = fundedCents - spentBefore;
  const unspent = Math.max(0, fundedCents - (spent.get(goal.id) ?? 0));
  const givenBack = Math.min(
    unspent,
    Math.max(0, hasNow - kept - allowance.now - allowance.ahead),
  );
  release(goal.id, givenBack);
  const left = hasNow - givenBack;
  const now = Math.min(allowance.now, Math.max(0, left - kept));
  const ahead = Math.min(allowance.ahead, Math.max(0, left - kept - now));
  held.set(goal.id, left - now - ahead);
  for (const [forMonth, cents] of [
    [month, now],
    [nextMonth, ahead],
  ] as const)
    replaceCents(collected.forMonth, goal.id, forMonth, cents);
}

/**
 * Books what a Bill still has after money past its cap left on `date`: what it
 * held when the month began and next month's collection stay, so what left
 * comes off this month's.
 */
export function bookBill(
  collected: CollectedCents,
  goalId: string,
  date: CalendarDay,
  { funded }: GoalBalances,
) {
  const month = calendarDayMonth(date);
  const cents =
    (funded.get(goalId) ?? 0) -
    (collected.spentAtMonthStart.get(goalId) ?? 0) -
    (collected.bills.held.get(goalId) ?? 0) -
    centsFor(collected.forMonth, goalId, shiftIsoMonth(month, 1));
  replaceCents(collected.forMonth, goalId, month, Math.max(0, cents));
}

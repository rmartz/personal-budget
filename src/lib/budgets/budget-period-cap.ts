/** What a Budget's carryover cap means for its periods (#1156, #1307). */
import {
  holdingOf,
  MONTHLY,
  type PeriodState,
} from "@/lib/budgets/budget-period-state";
import {
  laterCents,
  ownBalanceCents,
  type PeriodMoney,
} from "@/lib/budgets/period-money";
import { fillPeriods, periodRooms } from "@/lib/budgets/period-money-fill";
import type { Holding } from "@/lib/budgets/period-money-own";
import { type CalendarDay, dayBefore } from "@/lib/dates";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { GoalBalances } from "@/lib/goal-ledger-recipients";
import { goalSettingsOn } from "@/lib/goal-settings";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

/**
 * What a Budget may hold beyond its carryover cap: what its current period
 * has left of its own money, and what is in later ones.
 */
export function periodHeadroomCents(money: PeriodMoney, spent: number): number {
  return laterCents(money) + Math.max(0, ownBalanceCents(money, spent));
}

/** The carryover cap `goal` is set to on `date`, or Infinity without one. */
function capSetOn(goal: BudgetLedgerSavingsGoal, date: CalendarDay): number {
  const { targetAmount } = goalSettingsOn(goal, date);
  return targetAmount === undefined
    ? Infinity
    : dollarsToWholeCents(targetAmount);
}

/**
 * Brings the cap in force up to `date`. A higher one counts from the day it is
 * set. A lower one waits for the next period, `begunOn`, so one set on a
 * period's first day waits for the period after.
 */
export function updateCap(
  goal: BudgetLedgerSavingsGoal,
  money: PeriodMoney,
  date: CalendarDay,
  begunOn?: CalendarDay,
) {
  if (begunOn !== undefined) money.cap = capSetOn(goal, dayBefore(begunOn));
  money.cap = Math.max(money.cap, capSetOn(goal, date));
}

/** What a Budget may still hold past a lower cap that waits. */
export function waitingCapCents(
  goal: BudgetLedgerSavingsGoal,
  money: PeriodMoney,
  date: CalendarDay,
): number {
  const set = capSetOn(goal, date);
  return set === Infinity ? 0 : money.cap - set;
}

/**
 * What the current period had from earlier ones before its own money and
 * spending (#1451), below zero if they overspent. Money for the current period
 * counts in both what is held and its own, so it changes nothing here. This
 * relies on no deposit being earmarked for a Budget, which no period has.
 */
export function carriedInCents(
  money: PeriodMoney,
  { held, spent }: Holding,
): number {
  return held - laterCents(money) - ownBalanceCents(money, spent);
}

/** What a Budget's ended periods may still take without passing its cap. */
export function earlierLimit(
  goalId: string,
  money: PeriodMoney,
  balances: GoalBalances,
): number {
  // Spending past the period's own money doesn't count, since filling the
  // period frees what it took again.
  const carried = carriedInCents(money, holdingOf(goalId, balances));
  return Math.max(0, money.cap - carried);
}

/**
 * Puts what `goalId` has left past its carryover cap in its own periods that
 * are still short, before the rest leaves. A monthly Budget's all leaves.
 */
export function keepPastCap(
  goalId: string,
  date: CalendarDay,
  { balances, periods }: Pick<PeriodState, "balances" | "periods">,
) {
  const money = periods.get(goalId);
  if (money === undefined || money.cadence === MONTHLY) return;
  const { held, spent } = holdingOf(goalId, balances);
  // Its own leftover never pays for a raise: only money coming in does.
  const paidFor = {
    ...money,
    amount: Math.min(money.amount, money.paidAmount),
  };
  const pastCap = () => held - periodHeadroomCents(money, spent) - money.cap;
  const canKeep = () => Math.min(pastCap(), periodRooms(paidFor, date, 0).now);
  // Filling a period that has spent ahead frees money carried over, which can
  // be past the cap in turn.
  for (let keep = canKeep(); keep > 0; keep = canKeep())
    fillPeriods(paidFor, date, keep, 0);
}

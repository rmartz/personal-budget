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
import type { CalendarDay } from "@/lib/dates";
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

/** What a Budget's ended periods may still take without passing its cap. */
export function earlierLimit(
  goal: BudgetLedgerSavingsGoal,
  money: PeriodMoney,
  date: CalendarDay,
  balances: GoalBalances,
): number {
  const { targetAmount } = goalSettingsOn(goal, date);
  if (targetAmount === undefined) return Infinity;
  const { held, spent } = holdingOf(goal.id, balances);
  const carried = held - periodHeadroomCents(money, spent);
  return Math.max(0, dollarsToWholeCents(targetAmount) - carried);
}

/**
 * Puts what `goal` has left past its carryover cap in its own periods that
 * are still short, before the rest leaves. A monthly Budget's all leaves.
 */
export function keepPastCap(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  { balances, periods }: Pick<PeriodState, "balances" | "periods">,
) {
  const money = periods.get(goal.id);
  const { targetAmount } = goalSettingsOn(goal, date);
  if (money === undefined || targetAmount === undefined) return;
  if (money.cadence === MONTHLY) return;
  const { held, spent } = holdingOf(goal.id, balances);
  const past =
    held -
    periodHeadroomCents(money, spent) -
    dollarsToWholeCents(targetAmount);
  // Its own leftover never pays for a raise: only money coming in does.
  const paidFor = { ...money, amount: money.paidAmount };
  if (past > 0)
    fillPeriods(
      paidFor,
      date,
      Math.min(past, periodRooms(paidFor, date, 0).now),
      0,
    );
}

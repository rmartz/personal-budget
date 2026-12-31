/** What a Budget's carryover cap means for its periods (#1156, #1307). */
import {
  holdingOf,
  MONTHLY,
  type PeriodState,
} from "@/lib/budgets/budget-period-state";
import {
  currentPeriod,
  laterCents,
  ownBalanceCents,
  type PeriodMoney,
} from "@/lib/budgets/period-money";
import {
  fillPeriods,
  missing,
  periodRooms,
} from "@/lib/budgets/period-money-fill";
import type { Holding } from "@/lib/budgets/period-money-own";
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
  // What was carried over before this period's spending past its own money,
  // which filling the period frees again.
  const carried = held - laterCents(money) - ownBalanceCents(money, spent);
  return Math.max(0, dollarsToWholeCents(targetAmount) - carried);
}

/**
 * What `money` carried over past `cap`, spent or not, when its current period
 * may use `amount`. Spending past that uses carried-over money for good.
 */
function carriedPastCap(
  money: PeriodMoney,
  { held, spent }: Holding,
  { amount, cap }: { amount: number; cap: number },
): number {
  const carried = held - laterCents(money) - ownBalanceCents(money, spent);
  const overspent = Math.max(0, spent - money.spentBefore - amount);
  return Math.max(0, carried - overspent - cap);
}

/**
 * Counts carried-over money past a lowered cap that `goal` already spent as
 * its current period's own (#1398). Otherwise a deposit would pay for that
 * spending and free the money again, past the cap.
 */
function settleSpentPastCap(money: PeriodMoney, cap: number, holding: Holding) {
  const current = currentPeriod(money);
  const settled = Math.min(
    carriedPastCap(money, holding, { amount: money.amount, cap }),
    Math.max(0, -ownBalanceCents(money, holding.spent)),
    missing(money, current),
  );
  if (settled <= 0) return;
  current.filled += settled;
  current.settled = (current.settled ?? 0) + settled;
  current.settledCap = Math.min(current.settledCap ?? cap, cap);
}

/**
 * Takes back out of the current period what wouldn't have been settled at a
 * lower `amount`, which more of the spending is past. Call before lowering.
 */
export function settleForLess(
  money: PeriodMoney,
  amount: number,
  { held, spent }: Holding,
) {
  const current = currentPeriod(money);
  const { settled = 0, settledCap: cap = 0 } = current;
  if (settled <= 0) return;
  current.filled -= settled;
  const past = carriedPastCap(money, { held, spent }, { amount, cap });
  current.settled = Math.min(settled, past);
  current.filled += current.settled;
}

/**
 * Settles what `goal` already spent past its carryover cap, then puts what it
 * has left past it in its own periods that are still short, before the rest
 * leaves. All a monthly Budget has left past it leaves.
 */
export function keepPastCap(
  goal: BudgetLedgerSavingsGoal,
  date: CalendarDay,
  { balances, periods }: Pick<PeriodState, "balances" | "periods">,
) {
  const money = periods.get(goal.id);
  const { targetAmount } = goalSettingsOn(goal, date);
  if (money === undefined || targetAmount === undefined) return;
  const cap = dollarsToWholeCents(targetAmount);
  const { held, spent } = holdingOf(goal.id, balances);
  settleSpentPastCap(money, cap, { held, spent });
  if (money.cadence === MONTHLY) return;
  // Its own leftover never pays for a raise: only money coming in does.
  const paidFor = { ...money, amount: money.paidAmount };
  const pastCap = held - periodHeadroomCents(money, spent) - cap;
  const keep = Math.min(pastCap, periodRooms(paidFor, date, 0).now);
  if (keep > 0) fillPeriods(paidFor, date, keep, 0);
}

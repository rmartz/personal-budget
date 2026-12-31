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
 * Counts carried-over money past a lowered cap that `goal` already spent as
 * its current period's own (#1398). Otherwise a deposit would pay for that
 * spending and free the money again, past the cap.
 */
function settleSpentPastCap(money: PeriodMoney, cap: number, holding: Holding) {
  const { held, spent } = holding;
  const own = ownBalanceCents(money, spent);
  const carried = held - laterCents(money) - own;
  const current = currentPeriod(money);
  const short = missing(money, current);
  // Spending past the period's whole amount uses carried-over money for good.
  const past = carried - Math.max(0, -own - short) - cap;
  current.filled += Math.max(0, Math.min(-own, past, short));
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
  const cap = dollarsToWholeCents(targetAmount);
  const { held, spent } = holdingOf(goal.id, balances);
  settleSpentPastCap(money, cap, { held, spent });
  if (money.cadence === MONTHLY) return;
  // Its own leftover never pays for a raise: only money coming in does.
  const paidFor = { ...money, amount: money.paidAmount };
  const pastCap = () => held - periodHeadroomCents(money, spent) - cap;
  const canKeep = () => Math.min(pastCap(), periodRooms(paidFor, date, 0).now);
  // Filling a period that has spent ahead frees money carried over, which can
  // be past the cap in turn.
  for (let keep = canKeep(); keep > 0; keep = canKeep())
    fillPeriods(paidFor, date, keep, 0);
}

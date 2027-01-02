import type { BudgetAmount } from "@/lib/budgets/budget-repeat";
import { emptyPeriods } from "@/lib/budgets/period-money";
import { periodRooms } from "@/lib/budgets/period-money-fill";
import {
  type CalendarDay,
  calendarDayOf,
  formatIsoTimestamp,
} from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

// Far more than any ledger holds, so the probe takes all the free money.
const PROBE_AMOUNT = 1_000_000_000;
const PROBE_ID = "budget-opening-probe";

/**
 * The ledger's free money a budget created at `now` would open with, in
 * dollars: the replay run with a stand-in budget created then, which asks
 * for more than any ledger holds. So the Create Budget dialog says exactly
 * what the replay will give the budget it saves, whatever the deposits,
 * spending and overspending before `now`. Anything recorded after `now`,
 * or dated after it, is left out, as the replay leaves it out of the
 * opening (`fixedOpenings`).
 */
export function budgetOpeningFreeMoney(
  goals: readonly BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  now: Date,
): number {
  const probe: BudgetLedgerSavingsGoal = {
    id: PROBE_ID,
    ledgerId: goals[0]?.ledgerId ?? "",
    name: "",
    targetAmount: PROBE_AMOUNT,
    priority: Number.MAX_SAFE_INTEGER,
    closedPeriods: [],
    purchases: [],
    refills: true,
    monthlyAmount: PROBE_AMOUNT,
    openingAmount: PROBE_AMOUNT,
    createdAt: calendarDayOf(now),
    createdAtTime: formatIsoTimestamp(now),
  };
  return (
    computeLedgerGoalFunding([...goals, probe], transactions).opened[
      PROBE_ID
    ] ?? 0
  );
}

/**
 * What a budget created on `day` asks for to start with (#1068): its first
 * month's allowance, or with a cadence (#1307) what the rest of the month
 * needs (`periodRooms`). Its carryover cap doesn't limit it (#1156).
 */
export function budgetOpeningCost(
  { cadence, monthlyAmount, periodAmount }: BudgetAmount,
  day: CalendarDay,
): number {
  return cadence === undefined
    ? monthlyAmount
    : periodRooms(
        emptyPeriods(cadence, dollarsToWholeCents(periodAmount), day, 0),
        day,
      ).now / 100;
}

/**
 * What a new budget that asks for `asked` will start with: at most the
 * ledger's free money, never below zero.
 */
export function budgetStartingAmount(asked: number, freeMoney: number): number {
  return Math.max(0, Math.min(asked, freeMoney));
}

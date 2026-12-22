import { calendarDayOf, formatIsoTimestamp } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { computeLedgerGoalFunding } from "@/lib/goal-ledger-funding";

/**
 * Whether a budget's cap is below its monthly amount, which it never may be.
 * A budget with no cap (#1082) never is.
 */
export function capBelowMonthly({
  monthlyAmount,
  targetAmount,
}: {
  monthlyAmount?: number;
  targetAmount?: number;
}): boolean {
  // In whole cents, as the replay counts them.
  return (
    monthlyAmount !== undefined &&
    targetAmount !== undefined &&
    Math.round(targetAmount * 100) < Math.round(monthlyAmount * 100)
  );
}

/**
 * Whether a budget's cap is too small to hold this month's amount and next
 * month's together (#1156), so it can't keep a full month collected ahead.
 * Only a hint: the budget still saves. False with no cap or no monthly
 * amount.
 */
export function capBelowTwoMonths({
  monthlyAmount,
  targetAmount,
}: {
  monthlyAmount?: number;
  targetAmount?: number;
}): boolean {
  return (
    monthlyAmount !== undefined &&
    targetAmount !== undefined &&
    Math.round(targetAmount * 100) < 2 * Math.round(monthlyAmount * 100)
  );
}

/**
 * What a new budget asks to start with (#1068): its first month's
 * allowance, at most its cap if it has one. The replay bounds it by the
 * ledger's free money when the budget is created (`ledgerOpenings`).
 */
export function budgetOpeningAmount({
  monthlyAmount,
  targetAmount,
}: {
  monthlyAmount: number;
  targetAmount?: number;
}): number {
  return Math.min(monthlyAmount, targetAmount ?? Infinity);
}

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
 * What a new budget will start with (#1068): what it asks for
 * (`budgetOpeningAmount`), at most the ledger's free money, never below zero.
 */
export function budgetStartingAmount(
  budget: { monthlyAmount: number; targetAmount?: number },
  freeMoney: number,
): number {
  return Math.max(0, Math.min(budgetOpeningAmount(budget), freeMoney));
}

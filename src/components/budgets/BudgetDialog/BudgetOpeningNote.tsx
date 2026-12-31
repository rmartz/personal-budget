import { BUDGET_DIALOG_COPY as COPY } from "@/components/budgets/BudgetDialog/BudgetDialog.copy";
import { GoalFieldWarning } from "@/components/savings-goals/GoalFieldWarning";
import {
  budgetOpeningCost,
  budgetStartingAmount,
} from "@/lib/budgets/budget-opening";
import type { BudgetAmount } from "@/lib/budgets/budget-repeat";
import type { CalendarDay } from "@/lib/dates";
import { formatCurrency } from "@/lib/formatters";
import { dollarsToWholeCents } from "@/lib/reconciliation/to-cents";

export interface BudgetOpeningNoteProps {
  /** What the budget may spend and how often, as entered. */
  amount: BudgetAmount;
  /** The day it would be created. */
  today: CalendarDay;
  /** The ledger's free money the budget would open with now. */
  freeMoney: number;
}

/**
 * Says what a new budget will start with this month (#1068): neutrally when
 * the ledger's free money covers its first month, and as a warning, before
 * it is saved, when it covers only part of it or none.
 */
export function BudgetOpeningNote({
  amount,
  today,
  freeMoney,
}: BudgetOpeningNoteProps) {
  // What its first month needs, which its carryover cap doesn't limit.
  const asked = budgetOpeningCost(amount, today);
  const starting = budgetStartingAmount(asked, freeMoney);
  // In whole cents, as the replay counts: an amount entered past the cent
  // never reads as short of free money that covers it.
  const covered = dollarsToWholeCents(starting) >= dollarsToWholeCents(asked);
  return covered ? (
    <p role="status" className="text-xs text-muted-foreground">
      {amount.cadence?.unit === "week"
        ? COPY.openingFundedAhead({ amount: formatCurrency(starting) })
        : COPY.openingFunded(formatCurrency(starting))}
    </p>
  ) : (
    <GoalFieldWarning>
      {starting > 0
        ? COPY.openingPartlyFunded(
            formatCurrency(starting),
            formatCurrency(asked),
          )
        : COPY.openingUnfunded(formatCurrency(asked))}
    </GoalFieldWarning>
  );
}

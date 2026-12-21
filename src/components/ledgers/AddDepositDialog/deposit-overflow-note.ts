import type { DepositGoalOption } from "@/components/ledgers/AddDepositDialog/AddDepositDialog";
import { ADD_DEPOSIT_DIALOG_COPY } from "@/components/ledgers/AddDepositDialog/AddDepositDialog.copy";
import { formatCurrency } from "@/lib/formatters";

/**
 * What the note under "For" says when the deposit is more than the goal
 * needs: the goal takes what it needs, and the rest is shared as any deposit
 * is. A neutral note, not a warning: nothing is lost.
 */
export function depositOverflowNote(
  goal: DepositGoalOption | undefined,
  amount: number,
): string | undefined {
  if (goal === undefined || !(amount > goal.leftToFund)) return undefined;
  return goal.leftToFund > 0
    ? ADD_DEPOSIT_DIALOG_COPY.overflowNote(
        goal.name,
        formatCurrency(goal.leftToFund),
        formatCurrency(amount - goal.leftToFund),
      )
    : ADD_DEPOSIT_DIALOG_COPY.fullyFundedNote(
        goal.name,
        formatCurrency(amount),
      );
}

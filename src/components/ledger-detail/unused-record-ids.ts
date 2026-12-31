import { recordsNamedIn } from "@/lib/budgets/budget-removal";
import type { CalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { mayRemoveBudget, removesOutrightWhenNew } from "@/lib/goal-delete";

/**
 * Which of a ledger's open budgets, and goals with money already saved
 * (#849), deleting removes outright, as `deleteLedgerRecord` decides.
 */
export function unusedRecordIds(
  records: readonly BudgetLedgerSavingsGoal[],
  transactions: BudgetLedgerTransaction[],
  movedOutThrough: CalendarDay | undefined,
): Set<string> {
  const named = recordsNamedIn(transactions);
  return new Set(
    records
      .filter(
        (record) =>
          removesOutrightWhenNew(record) &&
          mayRemoveBudget(record, named, movedOutThrough, new Date()),
      )
      .map(({ id }) => id),
  );
}

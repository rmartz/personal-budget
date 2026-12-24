import {
  type ExpenseSpend,
  type ExpenseSpendInput,
  expenseSpendOf,
} from "@/components/ledger-transactions/AddExpenseDialog";
import {
  goalPickerOptionsOf,
  offeredGoalChoice,
} from "@/components/ledger-transactions/GoalPickerField";
import type { CalendarDay } from "@/lib/calendar-day";
import { spendNeedsNote } from "@/lib/ledgers/spend-outcome";

interface EditSpendInput extends ExpenseSpendInput {
  initialAmount: number;
  initialBudgetId: string;
  initialDate: CalendarDay;
}

/**
 * What an edited expense does past what the Ledger and its Budget hold
 * (#1250), as New Expense says it (#1217), checked against the context
 * without it (`editedExpenseSpendContext`). Undefined when there is nothing
 * to say, and for an expense left as it was, which the user has already
 * seen the result of.
 */
export function editSpendOf({
  initialAmount,
  initialBudgetId,
  initialDate,
  ...input
}: EditSpendInput): ExpenseSpend | undefined {
  const spend = expenseSpendOf(input);
  const unchanged =
    parseFloat(input.amount) === initialAmount &&
    input.date === initialDate &&
    spend.pickedBudgetId ===
      offeredGoalChoice(
        goalPickerOptionsOf(input.budgets, ["budget"]),
        initialBudgetId,
      );
  return unchanged || !spendNeedsNote(spend.outcome) ? undefined : spend;
}

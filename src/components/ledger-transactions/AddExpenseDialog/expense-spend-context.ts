import type { AddExpenseDialogProps } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog";
import { budgetAvailableAmounts } from "@/lib/budgets/budget-figures";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";

export interface ExpenseSpendContextInput {
  /** The budgets an expense can be spent from. */
  budgets: Parameters<typeof budgetAvailableAmounts>[0];
  /** The ledger's balances now; undefined while it isn't read whole. */
  ledger?: { cashBalance: number; investmentBalance: number };
  /** The ledger's posted transactions, as its balances count them. */
  posted: Parameters<typeof budgetAvailableAmounts>[1];
  /** The day transactions have posted by: its month is the current one. */
  postedThrough: CalendarDay;
}

/**
 * What the New Expense form checks a spend against (#1217): the ledger's
 * cash and invested share, and each budget's available amount, as the
 * ledger page shows them.
 */
export function expenseSpendContext({
  budgets,
  ledger,
  posted,
  postedThrough,
}: ExpenseSpendContextInput): Pick<
  AddExpenseDialogProps,
  "balance" | "budgetAvailable"
> {
  return {
    balance:
      ledger === undefined
        ? undefined
        : {
            cashBalance: ledger.cashBalance,
            investmentBalance: ledger.investmentBalance,
          },
    budgetAvailable: budgetAvailableAmounts(
      budgets,
      posted,
      calendarDayMonth(postedThrough),
    ),
  };
}

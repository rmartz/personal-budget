import type { AddExpenseDialogProps } from "@/components/ledger-transactions/AddExpenseDialog/AddExpenseDialog";
import { budgetAvailableAmounts } from "@/lib/budgets/budget-figures";
import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";

export interface ExpenseSpendContextInput {
  /** The budgets an expense can be spent from. */
  budgets: Parameters<typeof budgetAvailableAmounts>[0];
  /** The ledger's caps; undefined while it isn't read whole. */
  ledger?: LedgerCashCaps;
  /** The ledger's posted transactions, as its budgets' figures count them. */
  posted: BudgetLedgerTransaction[];
  /** Every one of its transactions, scheduled ones included, to replay. */
  transactions: BudgetLedgerTransaction[];
  /** The day transactions have posted by: its month is the current one. */
  postedThrough: CalendarDay;
}

/**
 * What the New Expense form checks a spend against (#1217): the ledger, to
 * replay with the spend in it, and each budget's available amount this
 * month, as the ledger page shows it.
 */
export function expenseSpendContext({
  budgets,
  ledger,
  posted,
  transactions,
  postedThrough,
}: ExpenseSpendContextInput): Pick<
  AddExpenseDialogProps,
  "budgetAvailable" | "ledgerSpend"
> {
  const month = calendarDayMonth(postedThrough);
  return {
    budgetAvailable: {
      amounts: budgetAvailableAmounts(budgets, posted, month),
      month,
    },
    ledgerSpend: ledger === undefined ? undefined : { ledger, transactions },
  };
}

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
  /** Its transactions dated later, which count from their dates. */
  scheduled: BudgetLedgerTransaction[];
  /** The day transactions have posted by: its month is the current one. */
  postedThrough: CalendarDay;
  /**
   * The transaction being edited (#1250), left out so the form counts its
   * new amount, date and Budget in its place.
   */
  excludeId?: string;
}

/**
 * What the New Expense form checks a spend against (#1217): the ledger, to
 * replay with the spend in it, and each budget's available amount this
 * month, as the ledger page shows it. The edit form leaves out the
 * expense it edits.
 */
export function expenseSpendContext({
  budgets,
  ledger,
  posted,
  scheduled,
  postedThrough,
  excludeId,
}: ExpenseSpendContextInput): Pick<
  AddExpenseDialogProps,
  "budgetAvailable" | "ledgerSpend"
> {
  const month = calendarDayMonth(postedThrough);
  const kept = (tx: BudgetLedgerTransaction) => tx.id !== excludeId;
  const others = posted.filter(kept);
  return {
    budgetAvailable: {
      amounts: budgetAvailableAmounts(budgets, others, month),
      month,
    },
    ledgerSpend:
      ledger === undefined
        ? undefined
        : { ledger, posted: others, scheduled: scheduled.filter(kept) },
  };
}

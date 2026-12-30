/**
 * The budgets a Ledger's page lists, its Bills among them, on two tabs
 * (#1064, #1291, #1346): what each has spent, and each Bill's row facts.
 */
import type {
  SavingsGoalListBills,
  SavingsGoalListBudgets,
} from "@/components/savings-goals";
import { billRowFactsById } from "@/lib/bills/bill-row";
import { budgetSpentAmounts } from "@/lib/budgets/budget-figures";
import { depositsNeeded } from "@/lib/budgets/deposits-needed";
import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import type { LedgerCashCaps } from "@/lib/ledgers/cash-cap";
import { postedTransactions } from "@/lib/ledgers/scheduled";

/** What the page's Bills need (#1291). */
export interface LedgerDetailBills extends Pick<
  SavingsGoalListBills,
  "accounts" | "cards" | "onEdit"
> {
  onAdd: () => void;
}

export interface LedgerBudgetsListInput {
  openBudgets: FundedBudget[];
  ledger: LedgerCashCaps | undefined;
  /** Every transaction of the ledger, scheduled ones too. */
  transactions: readonly BudgetLedgerTransaction[];
  postedThrough: CalendarDay;
  unused: ReadonlySet<string>;
  onEdit: SavingsGoalListBudgets["onEdit"];
  bills: LedgerDetailBills | undefined;
}

export function ledgerBudgetsList({
  openBudgets,
  ledger,
  transactions,
  postedThrough,
  unused,
  onEdit,
  bills,
}: LedgerBudgetsListInput): SavingsGoalListBudgets {
  const posted = postedTransactions([...transactions], postedThrough);
  const month = calendarDayMonth(postedThrough);
  return {
    depositsNeeded: depositsNeeded(openBudgets, month),
    items: openBudgets,
    spent: budgetSpentAmounts(posted),
    spentThisMonth: budgetSpentAmounts(posted, month),
    unused,
    onEdit,
    ...(bills === undefined
      ? {}
      : {
          bills: {
            accounts: bills.accounts,
            cards: bills.cards,
            facts: billRowFactsById(
              openBudgets,
              ledger,
              transactions,
              postedThrough,
            ),
            hintMonth: month,
            onEdit: bills.onEdit,
          },
        }),
  };
}

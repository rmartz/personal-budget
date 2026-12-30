import type { NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { DepositsNeeded } from "@/lib/budgets/deposits-needed";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import type { BudgetInput } from "@/services/budgets";

/**
 * A ledger's budgets, listed ahead of its goals (#1064), and its Bills, listed
 * apart (#1346).
 */
export interface SavingsGoalListBudgets {
  items: FundedBudget[];
  /** What each has spent, keyed by its id (`budgetSpentAmounts`). */
  spent: Record<string, number>;
  /** What each has spent this month, keyed by its id (#1156). */
  spentThisMonth: Record<string, number>;
  /**
   * The budgets, and goals with money already saved (#849), that deleting
   * removes as if they never existed (#1068): still new, nothing names them.
   */
  unused?: ReadonlySet<string>;
  /** What they need from this month's deposits and the next's (#1354). */
  depositsNeeded?: DepositsNeeded;
  onEdit: (id: string, data: BudgetInput) => Promise<void>;
  /** Its Bills' row facts and edit (#1291): a budget among them is a Bill's row. */
  bills?: SavingsGoalListBills;
}

/** What a Bill's row needs beyond a budget's (#1291). */
export interface SavingsGoalListBills {
  /** Each Bill's row facts (`billRowFacts`), keyed by its id. */
  facts: ReadonlyMap<string, BillRowFacts>;
  /** The month the rows' monthly hints start from (`hintMonth`). */
  hintMonth: string;
  /** For the edit dialog's "Paid from"; undefined until they load. */
  accounts: ReconciliationAccount[] | undefined;
  cards: CreditCard[] | undefined;
  onEdit: (id: string, input: NewBillInput) => Promise<void>;
}

import type { NewBillInput } from "@/lib/bills/bill-input";
import type { BillRowFacts } from "@/lib/bills/bill-row";
import type { MonthlyTargets } from "@/lib/budgets/monthly-targets";
import type { CreditCard } from "@/lib/firebase/schema/credit-cards";
import type { ReconciliationAccount } from "@/lib/firebase/schema/reconciliation-accounts";
import type { FundedBudget } from "@/lib/firebase/schema/savings-goals";
import type { BudgetInput } from "@/services/budgets";

/** What a list has: each kind is on its own tab (#1346, #1446). */
export type GoalsTableContent = "bills" | "budgets" | "goals";

/** A ledger's budgets and its Bills, which are budgets too. */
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
  /** Their targets for this month and the next, Bills' apart (#1354). */
  monthlyTargets?: MonthlyTargets;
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

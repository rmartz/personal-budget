import type { DepositChangeContext } from "@/components/ledger-transactions/EditTransactionDialog/edit-deposit";
import {
  editedExpenseSpendContext,
  type EditedExpenseSpendContextInput,
  type ExpenseSpendContext,
} from "@/components/ledger-transactions/expense-spend";
import {
  type BudgetLedgerTransaction,
  investedChangeOf,
  isPlainDeposit,
  isPlainExpense,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { CheckedLedger } from "@/lib/ledgers/cash-below-zero";
import { depositChangeBelowZero } from "@/lib/ledgers/deposit-outcome";

/** The ledger an edit or a delete is checked against, as the page holds it. */
export type LedgerOutcomeInput = Omit<
  EditedExpenseSpendContextInput,
  "expense"
>;

function checkedLedgerOf({
  ledger,
  posted,
  scheduled,
  postedThrough,
}: LedgerOutcomeInput): CheckedLedger | undefined {
  return ledger === undefined
    ? undefined
    : { ledger, posted, postedThrough, scheduled };
}

/**
 * What the edit form checks `tx` against: an expense, what it does past the
 * Ledger's cash and its Budget (#1250); a deposit, whether it takes the
 * cash below zero (#1264). A transfer or a move says nothing.
 */
export function editOutcomeContextFor(
  tx: BudgetLedgerTransaction,
  input: LedgerOutcomeInput,
): ExpenseSpendContext & { depositChange?: DepositChangeContext } {
  if (isPlainExpense(tx)) {
    return editedExpenseSpendContext({ ...input, expense: tx });
  }
  const ledger = checkedLedgerOf(input);
  return isPlainDeposit(tx) && ledger !== undefined
    ? { depositChange: { depositId: tx.id, ledger } }
    : {};
}

/**
 * How far below zero deleting a transaction takes the Ledger's cash, for
 * its delete confirmation: only deleting a deposit (#1264) or a move back to
 * cash (#1299) can, and only a ledger read whole is checked. Undefined while
 * it isn't.
 */
export function deleteBelowZeroFor(
  input: LedgerOutcomeInput,
): ((id: string) => number) | undefined {
  const ledger = checkedLedgerOf(input);
  if (ledger === undefined) return undefined;
  return (id) => {
    const tx = [...ledger.posted, ...ledger.scheduled].find(
      (candidate) => candidate.id === id,
    );
    return tx !== undefined && (isPlainDeposit(tx) || investedChangeOf(tx) < 0)
      ? depositChangeBelowZero({ depositId: id, ledger })
      : 0;
  };
}

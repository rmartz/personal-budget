import type {
  BudgetLedgerTransaction,
  EnteredDepositKind,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** What the edit dialog saves. */
export type EditTransactionInput = Pick<
  BudgetLedgerTransaction,
  "date" | "amount" | "description"
> & {
  /** The expense's notes; blank removes them. */
  notes: string;
  /**
   * The amount the dialog opened with, so an edit that leaves it alone can't
   * undo one saved meanwhile (`TransactionEdit`, #1337).
   */
  shownAmount: number;
  /**
   * The budget it was spent from, `null` for none; absent when the dialog
   * offered no budget field.
   */
  budgetId?: string | null;
  /**
   * The goal a deposit is for, `null` for all goals; absent when the dialog
   * offered no goal field, or the user left it as it was.
   */
  earmarkGoalId?: string | null;
  /**
   * `"oneOff"` to mark a deposit one-off (#849), `null` to clear the mark;
   * absent when the dialog offered none, or the user left it as it was.
   */
  kind?: EnteredDepositKind | null;
};

import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** The "For" picker a deposit's edit dialog shows (#981). */
export interface EarmarkChoice<T> {
  /** The goals offered, or undefined when the deposit gets no picker. */
  goals?: T[];
  /** The goal the deposit is for, if any. */
  initialGoalId?: string;
}

/**
 * A deposit can be for any of the ledger's open goals, or for all of them.
 * One already for a goal also keeps that goal on offer, through
 * `currentOption`, even once it has closed, moved away or been deleted: the
 * dialog writes the choice only when the user changes it. A transfer's
 * deposit half and an expense get no picker.
 */
export function earmarkChoiceFor<T extends { id: string }, C>(
  openGoals: T[],
  transaction: BudgetLedgerTransaction,
  currentOption: (goalId: string) => C,
): EarmarkChoice<T | C> {
  const { goalId } = transaction;
  const isPlainDeposit =
    transaction.type === BudgetLedgerTransactionType.Deposit &&
    transaction.transferId === undefined;
  if (!isPlainDeposit || (openGoals.length === 0 && goalId === undefined)) {
    return {};
  }
  const isOffered = openGoals.some((goal) => goal.id === goalId);
  return {
    goals:
      goalId === undefined || isOffered
        ? openGoals
        : [currentOption(goalId), ...openGoals],
    initialGoalId: goalId,
  };
}

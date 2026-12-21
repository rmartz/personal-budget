import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";

/** A deposit's own goal, offered once it is no longer open here. */
export interface EarmarkedGoalOption {
  id: string;
  name: string;
  kind: "goal";
}

/** The "For" picker a deposit's edit dialog shows (#981). */
export interface EarmarkChoice<T> {
  /** The goals offered, or undefined when the deposit gets no picker. */
  goals?: T[];
  /** The goal the deposit is for, if any. */
  initialGoalId?: string;
}

/**
 * A deposit can be for any of the ledger's open goals, or for all of them.
 * One already for a goal also keeps that goal on offer, even once it has
 * closed, moved away or been deleted: named from `records` (the ledger's
 * goals and budgets, closed ones too), else `unknownName`. The dialog writes
 * the choice only when the user changes it. A transfer's deposit half and
 * an expense get no picker, nor does a starting balance (#849), which stays
 * for all goals. `openGoals` is undefined while the goals load:
 * then there is no picker yet, but `initialGoalId` is already the deposit's
 * own, so the dialog doesn't reset once they arrive.
 */
export function earmarkChoiceFor<T extends { id: string }>(
  openGoals: T[] | undefined,
  transaction: BudgetLedgerTransaction,
  records: { id: string; name: string }[],
  unknownName: string,
): EarmarkChoice<T | EarmarkedGoalOption> {
  const { goalId } = transaction;
  const isPlainDeposit =
    transaction.type === BudgetLedgerTransactionType.Deposit &&
    transaction.transferId === undefined &&
    transaction.kind !== "startingBalance";
  if (!isPlainDeposit) return {};
  if (openGoals === undefined) return { initialGoalId: goalId };
  if (openGoals.length === 0 && goalId === undefined) return {};
  const isOffered = openGoals.some((goal) => goal.id === goalId);
  const current = (id: string): EarmarkedGoalOption => ({
    id,
    name: records.find((record) => record.id === id)?.name ?? unknownName,
    kind: "goal",
  });
  return {
    goals:
      goalId === undefined || isOffered
        ? openGoals
        : [current(goalId), ...openGoals],
    initialGoalId: goalId,
  };
}

import type { DeleteTransactionDialogProps } from "@/components/ledger-transactions/DeleteTransactionDialog";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow";
import { computeRunningBalances } from "@/components/ledger-transactions/running-balances";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { goalLinkOf } from "@/lib/ledgers/goal-purchase";

/**
 * The history's rows: each transaction with its running balance and the
 * goal or budget it names. A row's goal is looked up only among this
 * ledger's goals (`goalNames`, left out until they load): a goal missing
 * from them has been deleted, or, for a deposit, has moved away.
 */
export function transactionRowsOf(
  transactions: BudgetLedgerTransaction[],
  goalNames: Partial<Record<string, string>> | undefined,
  budgetIds: ReadonlySet<string> | undefined,
): LedgerTransactionRowData[] {
  return computeRunningBalances(transactions).map((tx) => {
    const link = goalLinkOf(tx);
    // Half of a moved goal's funding transfer: read-only, so the two halves
    // never come apart.
    const isGoalTransfer =
      link?.kind === "transferIn" || link?.kind === "transferOut";
    const isBudget =
      link !== undefined && (budgetIds?.has(link.goalId) ?? false);
    return {
      ...tx,
      isGoalTransfer,
      // A purchase or deposit keeps its mark when its goal is gone.
      goalLink:
        link === undefined || isGoalTransfer
          ? undefined
          : {
              goalId: link.goalId,
              goalName: goalNames?.[link.goalId],
              isGoalDeleted:
                goalNames !== undefined && goalNames[link.goalId] === undefined,
              isBudget,
              // A deposit naming a budget refills it: it reads as the
              // budget's, not as a goal's earmark.
              isEarmark: link.kind === "earmark" && !isBudget,
            },
    };
  });
}

/** A closed goal, as deleting one of its purchases needs it. */
export interface ClosedGoal {
  /** The expense of the purchase it closed on, if it closed on one. */
  closingTransactionId?: string;
}

/**
 * What the delete dialog says about a row's goal. Only a goal's purchase
 * asks what becomes of its goal. Budget spending is a plain expense (#759).
 * An earmarked deposit names its goal while that goal is open in this
 * ledger: a closed goal released its funding when it closed, so deleting
 * the deposit takes nothing from it in particular.
 */
export function deleteDialogPropsOf(
  row: LedgerTransactionRowData | undefined,
  closedGoals: Partial<Record<string, ClosedGoal>> | undefined,
): Pick<
  DeleteTransactionDialogProps,
  | "billName"
  | "closedGoalPurchase"
  | "earmarkGoalName"
  | "goalName"
  | "isGoalDeleted"
> {
  const link = row?.goalLink;
  // A live Bill's payment: deleting it skips the payment (#1291). A deleted
  // Bill's has no next payment to carry on with.
  if (
    link !== undefined &&
    row?.billDueOn !== undefined &&
    !link.isGoalDeleted
  ) {
    return { billName: link.goalName };
  }
  if (link === undefined || link.isBudget === true) return {};
  const closedGoal = closedGoals?.[link.goalId];
  if (link.isEarmark === true) {
    return closedGoal === undefined ? { earmarkGoalName: link.goalName } : {};
  }
  return {
    goalName: link.goalName,
    ...(closedGoal === undefined
      ? {}
      : {
          closedGoalPurchase:
            closedGoal.closingTransactionId === row?.id ? "closing" : "other",
        }),
    isGoalDeleted: link.isGoalDeleted,
  };
}

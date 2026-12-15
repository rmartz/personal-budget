import { getDatabase, push, ref, runTransaction } from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  type FirebaseBudgetLedgerSavingsGoal,
  savingsGoalPurchaseToFirebase,
} from "@/lib/firebase/schema/savings-goals";

import { deleteSavingsGoalAndReorder } from "./savings-goals";
import { createTransaction, deleteTransaction } from "./transactions";

export interface PurchaseGoalInput {
  amount: number;
  date: Date;
  description: string;
  /** Close the goal with this purchase instead of keeping it open. */
  isFinalPurchase: boolean;
}

/** The parts of a linked expense that its goal purchase mirrors. */
export interface LinkedExpenseChange {
  amount: number;
  date: Date;
}

function db() {
  return getDatabase(getClientApp());
}

function goalsRef(uid: string, ledgerId: string) {
  return ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`);
}

function goalRef(uid: string, ledgerId: string, goalId: string) {
  return ref(
    db(),
    `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}/${goalId}`,
  );
}

/** The local calendar day of `date`, as `YYYY-MM-DD`. */
function purchaseDay(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function addPurchaseToGoal(
  uid: string,
  goal: BudgetLedgerSavingsGoal,
  purchase: { amount: number; date: string; transactionId: string },
): Promise<void> {
  const purchaseId = push(goalRef(uid, goal.ledgerId, goal.id)).key;
  if (!purchaseId) {
    throw new Error("Failed to generate goal purchase key");
  }
  const result = await runTransaction(
    goalRef(uid, goal.ledgerId, goal.id),
    (current: FirebaseBudgetLedgerSavingsGoal | null) => {
      // Never write a purchase into a goal that is gone: it would leave a
      // partial record behind. A null may only mean nothing is cached yet, so
      // write it back and let Firebase retry with the stored goal.
      if (current === null) return current;
      return {
        ...current,
        purchases: {
          ...current.purchases,
          [purchaseId]: savingsGoalPurchaseToFirebase(purchase),
        },
      };
    },
  );
  if (!result.snapshot.exists()) {
    throw new Error(`Savings goal ${goal.id} no longer exists`);
  }
}

/**
 * Records a purchase towards a goal as an expense in the goal's ledger. A
 * final purchase closes the goal; any other keeps it open and adds the
 * purchase, linked to the expense, to the goal's purchases. The expense is
 * removed again if the goal cannot be updated.
 */
export async function purchaseGoal(
  uid: string,
  goal: BudgetLedgerSavingsGoal,
  data: PurchaseGoalInput,
): Promise<void> {
  const description =
    data.description.trim() !== "" ? data.description.trim() : goal.name;
  const transaction = await createTransaction(uid, goal.ledgerId, {
    type: BudgetLedgerTransactionType.Expense,
    date: data.date,
    amount: data.amount,
    description,
  });
  try {
    if (data.isFinalPurchase) {
      await deleteSavingsGoalAndReorder(uid, goal.ledgerId, goal.id);
    } else {
      await addPurchaseToGoal(uid, goal, {
        amount: data.amount,
        date: purchaseDay(data.date),
        transactionId: transaction.id,
      });
    }
  } catch (err) {
    let rollbackErr: unknown;
    try {
      await deleteTransaction(uid, goal.ledgerId, transaction.id);
    } catch (e) {
      rollbackErr = e;
    }
    if (rollbackErr !== undefined) {
      throw new AggregateError(
        [err, rollbackErr],
        "Goal update failed and transaction rollback also failed",
        { cause: err },
      );
    }
    throw err;
  }
}

/** Closes a goal without recording another purchase. */
export async function completeGoal(
  uid: string,
  goal: BudgetLedgerSavingsGoal,
): Promise<void> {
  await deleteSavingsGoalAndReorder(uid, goal.ledgerId, goal.id);
}

function syncGoal(
  goal: FirebaseBudgetLedgerSavingsGoal,
  transactionId: string,
  change: LinkedExpenseChange | undefined,
): FirebaseBudgetLedgerSavingsGoal {
  const purchases = Object.entries(goal.purchases ?? {}).flatMap(
    ([purchaseId, purchase]) =>
      purchase.transactionId !== transactionId
        ? [[purchaseId, purchase] as const]
        : change === undefined
          ? []
          : [
              [
                purchaseId,
                {
                  ...purchase,
                  amount: change.amount,
                  date: purchaseDay(change.date),
                },
              ] as const,
            ],
  );
  return {
    name: goal.name,
    targetAmount: goal.targetAmount,
    fundedAmount: goal.fundedAmount,
    priority: goal.priority,
    ...(purchases.length > 0
      ? { purchases: Object.fromEntries(purchases) }
      : {}),
  };
}

/**
 * Keeps goal purchases in step with the ledger expense each one is linked
 * to: `change` updates the purchase's amount and date, and `undefined` (the
 * expense was deleted) removes the purchase. Does nothing when no goal in the
 * ledger links to the transaction.
 */
export async function syncGoalPurchaseWithTransaction(
  uid: string,
  ledgerId: string,
  transactionId: string,
  change: LinkedExpenseChange | undefined,
): Promise<void> {
  await runTransaction(
    goalsRef(uid, ledgerId),
    (current: Record<string, FirebaseBudgetLedgerSavingsGoal> | null) => {
      // A null here may only mean nothing is cached yet: writing it back makes
      // Firebase retry with the stored goals.
      if (current === null) return current;
      return Object.fromEntries(
        Object.entries(current).map(([goalId, goal]) => [
          goalId,
          syncGoal(goal, transactionId, change),
        ]),
      );
    },
  );
}

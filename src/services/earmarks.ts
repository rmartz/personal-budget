import { get, getDatabase, ref } from "firebase/database";

import { getClientApp } from "@/lib/firebase/client";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  firebaseToBudgetLedgerSavingsGoal,
  isGoalDeleted,
  isGoalNotBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";

function db() {
  return getDatabase(getClientApp());
}

/**
 * Throws unless a deposit can be newly earmarked for `goalId` (#981): an
 * open goal, not a budget, in this ledger, as stored now. The form offers
 * only these, but another tab, or a goal closed or deleted meanwhile, can
 * still get here. A deposit keeping its earmark needs no check: it stays
 * as stored, whatever has become of the goal since.
 */
export async function assertCanEarmark(
  uid: string,
  ledgerId: string,
  goalId: string,
): Promise<void> {
  const snapshot = await get(
    ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}/${goalId}`),
  );
  // A goal that can't be read is refused like a missing one.
  const goal = snapshot.exists()
    ? readOrReport(goalId, () =>
        firebaseToBudgetLedgerSavingsGoal(goalId, ledgerId, snapshot.val()),
      )
    : undefined;
  if (
    goal === undefined ||
    !isGoalNotBudget(goal) ||
    !isGoalOpen(goal) ||
    isGoalDeleted(goal)
  ) {
    throw new Error(`Goal ${goalId} is not open in this ledger`);
  }
}

/**
 * Throws unless an edit may give the transaction the earmark `goalId`
 * (`null` to take its earmark off): only a deposit that is no half of a
 * goal transfer has one, and a new goal must pass `assertCanEarmark`.
 */
export async function checkEarmarkEdit(
  uid: string,
  ledgerId: string,
  current: BudgetLedgerTransaction,
  goalId: string | null,
): Promise<void> {
  if (
    current.type !== BudgetLedgerTransactionType.Deposit ||
    current.transferId !== undefined
  ) {
    throw new Error(`Transaction ${current.id} can't be earmarked`);
  }
  if (goalId !== null && goalId !== current.goalId) {
    await assertCanEarmark(uid, ledgerId, goalId);
  }
}

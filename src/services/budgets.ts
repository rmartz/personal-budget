import { get, getDatabase, ref } from "firebase/database";

import { budgetOpeningAmount } from "@/lib/budgets/budget-opening";
import { recordsNamedIn } from "@/lib/budgets/budget-removal";
import { getClientApp } from "@/lib/firebase/client";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { readCollection } from "@/lib/firebase/schema/parse-collection";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  createSavingsGoal,
  deleteSavingsGoalAndReorder,
} from "@/services/savings-goals";

/** What the user enters for a budget (#759). */
export interface BudgetInput {
  name: string;
  /** Its cap: the most it holds, available and collected together. */
  targetAmount: number;
  /** What it collects from deposits each month, for spending the next. */
  monthlyAmount: number;
}

/**
 * Creates a budget: a record stored with the ledger's goals that refills
 * (`refills`) by collecting up to its monthly amount from each month's
 * deposits, ahead of the goals, last in their shared priority order. It is
 * stored with `kind` "multi", so a client from before budgets reads it as a
 * multi-purchase goal.
 * Like a new goal, it takes funding from today on. It starts funded for its
 * first month from the ledger's free money (#1068): it asks for its monthly
 * amount, at most its cap (`budgetOpeningAmount`), and the replay gives it
 * what the free money covers when it is created (`fixedOpenings`). Editing it
 * later never changes its opening.
 */
export async function createBudget(
  uid: string,
  ledgerId: string,
  { monthlyAmount, name, targetAmount }: BudgetInput,
): Promise<BudgetLedgerSavingsGoal> {
  return createSavingsGoal(uid, ledgerId, {
    name,
    targetAmount,
    kind: "multi",
    monthlyAmount,
    openingAmount: budgetOpeningAmount({ monthlyAmount, targetAmount }),
    purchases: [],
    refills: true,
  });
}

/**
 * Deletes a ledger's goal or budget (`deleteSavingsGoalAndReorder`). A budget
 * no transaction names (`recordsNamedIn`) has had nothing spent from it, so
 * it is removed as if it never existed (#1068): the replay shares what it
 * collected as though it had never been created, and its opening stays free.
 * If any transaction can't be read, it can't tell, so the budget is deleted
 * as usual, kept and hidden.
 */
export async function deleteLedgerRecord(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<void> {
  const path = `budgetLedgerTransactions/${ledgerId}`;
  const snapshot = await get(
    ref(getDatabase(getClientApp()), `users/${uid}/${path}`),
  );
  const { hasUnreadable, records } = readCollection(
    path,
    snapshot.val(),
    (txId, entry) => firebaseToBudgetLedgerTransaction(txId, ledgerId, entry),
  );
  await deleteSavingsGoalAndReorder(uid, ledgerId, id, {
    removeIfBudget: !hasUnreadable && !recordsNamedIn(records).has(id),
  });
}

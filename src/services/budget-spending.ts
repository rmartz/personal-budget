import { get, getDatabase, ref } from "firebase/database";

import { canSpendFromBudgetOn } from "@/lib/budgets/budget-figures";
import type { CalendarDay } from "@/lib/calendar-day";
import { getClientApp } from "@/lib/firebase/client";
import { readOrReport } from "@/lib/firebase/read-or-report";
import {
  type BudgetLedgerSavingsGoal,
  type BudgetOnly,
  firebaseToBudgetLedgerSavingsGoal,
  isBill,
  isBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";

function db() {
  return getDatabase(getClientApp());
}

/**
 * The ledger's record `id` if it is a budget, as stored now. A record that
 * can't be read is no budget it can vouch for, so it is undefined too, and
 * reported (`readOrReport`).
 */
export async function getStoredBudget(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<BudgetOnly<BudgetLedgerSavingsGoal> | undefined> {
  const snapshot = await get(
    ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}/${id}`),
  );
  if (!snapshot.exists()) return undefined;
  const record = readOrReport(id, () =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, snapshot.val()),
  );
  return record !== undefined && isBudget(record) ? record : undefined;
}

/**
 * Throws unless an expense on `date` can be spending from budget `budgetId`:
 * dated on or after the day it was created (`canSpendFromBudgetOn`), and,
 * for spending newly assigned to it, the budget must be open in this ledger.
 * Spending it already has may keep a deleted budget. Nothing new is spent
 * from a Bill: its spending is only its own payments (#1291, design
 * section 10). The form checks the same, but another tab or a budget
 * deleted meanwhile can still get here.
 */
export async function assertCanSpendFromBudget(
  uid: string,
  ledgerId: string,
  budgetId: string,
  date: CalendarDay,
  { newlyAssigned }: { newlyAssigned: boolean },
): Promise<void> {
  const budget = await getStoredBudget(uid, ledgerId, budgetId);
  if (budget === undefined || (newlyAssigned && !isGoalOpen(budget))) {
    throw new Error(`Budget ${budgetId} is not open in this ledger`);
  }
  if (newlyAssigned && isBill(budget)) {
    throw new Error(`Bill ${budgetId} takes only its own payments`);
  }
  if (!canSpendFromBudgetOn(budget, date)) {
    throw new Error(
      `Budget ${budgetId} can't take spending dated before it was created`,
    );
  }
}

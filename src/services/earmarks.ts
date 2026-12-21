import { get, getDatabase, ref } from "firebase/database";

import type { CalendarDay } from "@/lib/calendar-day";
import { isEarmarkFrozenOn, latestMoveOut } from "@/lib/earmarks/earmark-lock";
import { getClientApp } from "@/lib/firebase/client";
import {
  type BudgetLedgerTransaction,
  BudgetLedgerTransactionType,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { parseCollection } from "@/lib/firebase/schema/parse-collection";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
  isGoalDeleted,
  isGoalNotBudget,
  isGoalOpen,
} from "@/lib/firebase/schema/savings-goals";

function db() {
  return getDatabase(getClientApp());
}

interface StoredGoalRecords {
  records: BudgetLedgerSavingsGoal[];
  /** Whether a record couldn't be read, which may hide a move out. */
  hasUnreadable: boolean;
}

/** The ledger's goal records as stored now, deleted and moved ones too. */
async function storedGoalRecords(
  uid: string,
  ledgerId: string,
): Promise<StoredGoalRecords> {
  const snapshot = await get(
    ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`),
  );
  if (!snapshot.exists()) return { records: [], hasUnreadable: false };
  const data = snapshot.val() as Record<string, unknown>;
  const records = parseCollection(data, (id, entry) =>
    firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
  );
  return {
    records,
    hasUnreadable: records.length < Object.keys(data).length,
  };
}

/**
 * Throws if a deposit dated `date` keeps what it is for (`latestMoveOut`),
 * or if an unreadable record leaves that unknown: the lock fails closed.
 */
function assertUnfrozen(
  { records, hasUnreadable }: StoredGoalRecords,
  date: CalendarDay,
): void {
  if (hasUnreadable) {
    throw new Error(
      "A goal in this ledger couldn't be read, so what a deposit is for can't be checked",
    );
  }
  if (isEarmarkFrozenOn(date, latestMoveOut(records))) {
    throw new Error(
      `A deposit dated ${date} keeps what it is for: a goal moved out of this ledger then or later`,
    );
  }
}

function assertOpenGoal(
  records: BudgetLedgerSavingsGoal[],
  goalId: string,
): void {
  const goal = records.find((record) => record.id === goalId);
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
 * Throws unless a new deposit dated `date` can be earmarked for `goalId`
 * (#981): an open goal, not a budget, in this ledger, as stored now, and a
 * date after the ledger's latest move out (`latestMoveOut`, #991). The form
 * offers only these, but another tab, or a goal closed or moved meanwhile,
 * can still get here.
 */
export async function assertCanEarmark(
  uid: string,
  ledgerId: string,
  goalId: string,
  date: CalendarDay,
): Promise<void> {
  const stored = await storedGoalRecords(uid, ledgerId);
  assertOpenGoal(stored.records, goalId);
  assertUnfrozen(stored, date);
}

/**
 * Throws unless an edit may leave the transaction with the earmark it asks
 * for, dated `date`. `goalId` is the new earmark (`null` for all goals), or
 * undefined to keep the current one. Only a deposit that is no half of a
 * goal transfer has an earmark. A newly picked goal must be open. On or
 * before the ledger's latest move out (#991), the earmark can't be set,
 * changed or removed, whichever of the old and new dates falls there, and an
 * earmarked deposit can't be re-dated into or out of that span. Keeping the
 * earmark and the date needs no read, so amounts always stay editable.
 */
export async function checkEarmarkEdit(
  uid: string,
  ledgerId: string,
  current: BudgetLedgerTransaction,
  goalId: string | null | undefined,
  date: CalendarDay,
): Promise<void> {
  const isPlainDeposit =
    current.type === BudgetLedgerTransactionType.Deposit &&
    current.transferId === undefined;
  if (!isPlainDeposit) {
    if (goalId !== undefined) {
      throw new Error(`Transaction ${current.id} can't be earmarked`);
    }
    return;
  }
  const changesGoal =
    goalId !== undefined && (goalId ?? undefined) !== current.goalId;
  const nextGoalId = goalId === undefined ? current.goalId : goalId;
  const redates = date !== current.date;
  // Each date that has, or would have, an earmark it can't lose or gain.
  const checkFrom = changesGoal || (redates && current.goalId !== undefined);
  const checkTo =
    changesGoal || (redates && nextGoalId !== undefined && nextGoalId !== null);
  if (!checkFrom && !checkTo) return;
  const stored = await storedGoalRecords(uid, ledgerId);
  if (changesGoal && goalId !== null) assertOpenGoal(stored.records, goalId);
  if (checkFrom) assertUnfrozen(stored, current.date);
  if (checkTo) assertUnfrozen(stored, date);
}

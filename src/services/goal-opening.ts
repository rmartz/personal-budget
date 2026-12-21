import { get, getDatabase, ref } from "firebase/database";

import { calendarDayMonth } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { readCollection } from "@/lib/firebase/schema/parse-collection";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import type { LedgerRead } from "@/lib/goal-delete";
import { goalOpeningFreeMoney, mayEditGoalOpening } from "@/lib/goal-opening";

/**
 * The ledger's free money for a goal's "Already saved" (#849) while it can
 * still change: an amount above it is allowed, with a warning.
 */
export interface GoalOpeningFreeMoney {
  /** The ledger's free money when the goal was created, in dollars. */
  freeMoney: number;
}

/**
 * Whether goal `goal`'s "Already saved" (#849) can still change, and the
 * ledger's free money when it was created (`mayEditGoalOpening`,
 * `goalOpeningFreeMoney`), read from
 * the goal's ledger and the closed snapshot of the month it was created in.
 * `undefined` once it can't, including when a record can't be read.
 */
export async function loadGoalOpening(
  uid: string,
  goal: Pick<BudgetLedgerSavingsGoal, "createdAt" | "id" | "ledgerId">,
): Promise<GoalOpeningFreeMoney | undefined> {
  if (goal.createdAt === undefined) return undefined;
  const { ledgerId } = goal;
  const db = getDatabase(getClientApp());
  const month = calendarDayMonth(goal.createdAt);
  const [goals, transactions, closed] = await Promise.all([
    get(ref(db, `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`)),
    get(ref(db, `users/${uid}/budgetLedgerTransactions/${ledgerId}`)),
    get(ref(db, `users/${uid}/reconciliations/${month}/closed`)),
  ]);
  const read: LedgerRead = {
    createdMonthClosed: closed.exists(),
    records: readCollection(
      `budgetLedgerSavingsGoals/${ledgerId}`,
      goals.val(),
      (id, entry) => firebaseToBudgetLedgerSavingsGoal(id, ledgerId, entry),
    ),
    transactions: readCollection(
      `budgetLedgerTransactions/${ledgerId}`,
      transactions.val(),
      (id, entry) => firebaseToBudgetLedgerTransaction(id, ledgerId, entry),
    ),
  };
  const record = read.records.records.find(({ id }) => id === goal.id);
  if (record === undefined || !mayEditGoalOpening(read, record, new Date())) {
    return undefined;
  }
  const freeMoney = goalOpeningFreeMoney(
    read.records.records,
    read.transactions.records,
    goal.id,
  );
  return freeMoney === undefined ? undefined : { freeMoney };
}

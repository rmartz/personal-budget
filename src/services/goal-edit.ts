import { getDatabase, push, ref, runTransaction } from "firebase/database";

import { type CalendarDay, todayCalendarDay } from "@/lib/calendar-day";
import { getClientApp } from "@/lib/firebase/client";
import { BudgetLedgerTransactionType } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { FundedSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { moveGoal, type StoredGoalsByLedger } from "@/lib/goal-move";
import { GOAL_MOVE_COPY } from "@/services/goal-edit.copy";
import { changeLedgerGoals } from "@/services/savings-goals";
import { createTransaction, deleteTransaction } from "@/services/transactions";

function db() {
  return getDatabase(getClientApp());
}

export interface EditSavingsGoalInput {
  name: string;
  targetAmount: number;
  /** The ledger the goal belongs to; a different one moves the goal there. */
  ledgerId: string;
}

/**
 * Saves a goal's name and target, and moves it to another ledger when
 * `data.ledgerId` differs from its own. A moved goal goes last in the new
 * ledger's priorities and takes its unspent funding with it, as a transfer
 * out of the old ledger and in to the new one on the day of the move
 * (`transferFunding`); the old ledger keeps its history (`moveGoal`), and the
 * goals left behind close up. The transfer is undone if the move fails.
 * A goal with purchases can't move: their expenses stay in its ledger.
 */
export async function editSavingsGoal(
  uid: string,
  goal: FundedSavingsGoal,
  data: EditSavingsGoalInput,
): Promise<void> {
  if (data.ledgerId === goal.ledgerId) {
    // A transaction, not a plain update: a goal deleted or moved meanwhile
    // must not come back as a half-written stub.
    const saved = await changeLedgerGoals(uid, goal.ledgerId, (goals) =>
      goals.some((g) => g.id === goal.id)
        ? goals.map((g) =>
            g.id === goal.id
              ? { ...g, name: data.name, targetAmount: data.targetAmount }
              : g,
          )
        : undefined,
    );
    if (!saved) throw new Error(`Savings goal ${goal.id} no longer exists`);
    return;
  }
  const movedAt = todayCalendarDay();
  const tombstoneId = push(
    ref(db(), `users/${uid}/budgetLedgerSavingsGoals/${goal.ledgerId}`),
  ).key;
  if (!tombstoneId) throw new Error("Failed to generate savings goal key");
  const transfers = await transferFunding(uid, goal, data, {
    date: movedAt,
    tombstoneId,
  });
  let failure: "has-purchases" | "missing" | undefined;
  try {
    // One transaction over every ledger's goals: the goal is never in both
    // ledgers or neither, and a purchase recorded meanwhile stops the move.
    const result = await runTransaction(
      ref(db(), `users/${uid}/budgetLedgerSavingsGoals`),
      (current: StoredGoalsByLedger | null) => {
        // A null may only mean nothing is cached yet: write it back so
        // Firebase retries with what is stored.
        if (current === null) return current;
        const moved = moveGoal(current, {
          goalId: goal.id,
          movedAt,
          tombstoneId,
          fromLedgerId: goal.ledgerId,
          toLedgerId: data.ledgerId,
          name: data.name,
          targetAmount: data.targetAmount,
        });
        failure = moved.ok ? undefined : moved.reason;
        return moved.ok ? moved.goals : undefined;
      },
    );
    if (failure === "has-purchases") {
      throw new Error(`Savings goal ${goal.id} has purchases and can't move`);
    }
    if (
      !result.committed ||
      failure === "missing" ||
      !result.snapshot.exists()
    ) {
      throw new Error(`Savings goal ${goal.id} no longer exists`);
    }
  } catch (err) {
    await Promise.all(
      transfers.map((transfer) =>
        deleteTransaction(uid, transfer.ledgerId, transfer.id),
      ),
    );
    throw err;
  }
}

/**
 * Records a moving goal's unspent funding leaving its old ledger and arriving
 * in its new one on `date`: an expense against the goal's old-ledger record
 * (`tombstoneId`), which uses up its funding there, and a deposit for the goal
 * in the new ledger, which funds it alone (`isGoalTransferIn`). The two share
 * a `transferId` (`isGoalTransfer`), and the amount is fixed at the move:
 * later edits to the old ledger don't change it.
 *
 * @returns The transactions written, none when there is no unspent funding.
 */
async function transferFunding(
  uid: string,
  goal: FundedSavingsGoal,
  data: EditSavingsGoalInput,
  { date, tombstoneId }: { date: CalendarDay; tombstoneId: string },
): Promise<{ id: string; ledgerId: string }[]> {
  const spent = goal.purchases.reduce((sum, p) => sum + p.amount, 0);
  const amount = Math.round((goal.fundedAmount - spent) * 100) / 100;
  if (amount <= 0) return [];
  const out = await createTransaction(uid, goal.ledgerId, {
    type: BudgetLedgerTransactionType.Expense,
    date,
    amount,
    description: GOAL_MOVE_COPY.transferOut(data.name),
    goalId: tombstoneId,
    transferId: tombstoneId,
  });
  try {
    const into = await createTransaction(uid, data.ledgerId, {
      type: BudgetLedgerTransactionType.Deposit,
      date,
      amount,
      description: GOAL_MOVE_COPY.transferIn(data.name),
      goalId: goal.id,
      transferId: tombstoneId,
    });
    return [
      { id: out.id, ledgerId: goal.ledgerId },
      { id: into.id, ledgerId: data.ledgerId },
    ];
  } catch (err) {
    await deleteTransaction(uid, goal.ledgerId, out.id);
    throw err;
  }
}

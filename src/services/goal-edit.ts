import { getDatabase, push, ref } from "firebase/database";

import { todayCalendarDay } from "@/lib/calendar-day";
import { getClientApp } from "@/lib/firebase/client";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import {
  type GoalMoveRefusal,
  moveGoalWithFunding,
} from "@/lib/goal-move-with-funding";
import { editGoalOpeningIn, type GoalOpeningEdit } from "@/lib/goal-opening";
import { UnreadableLedgerError } from "@/lib/unreadable-ledger-error";
import { updateSavingsGoal } from "@/services/savings-goals";
import { runUserDataTransaction } from "@/services/user-data-transaction";

function db() {
  return getDatabase(getClientApp());
}

export interface EditSavingsGoalInput {
  name: string;
  targetAmount: number;
  /** The ledger the goal belongs to; a different one moves the goal there. */
  ledgerId: string;
  /**
   * A changed "Already saved" (#849), in dollars; $0 removes it. Only while
   * the goal is still new (`mayEditGoalOpening`), and never with a move.
   */
  openingAmount?: number;
}

/**
 * Saves a goal's name, target and "Already saved" (#849) in one transaction
 * over the user's data, so the check that it is still new and the write
 * agree (`editGoalOpeningIn`). Refused once it isn't, or when the goal is
 * gone.
 */
async function editGoalOpening(
  uid: string,
  goal: Pick<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
  edit: GoalOpeningEdit,
): Promise<void> {
  // An object, not a `let`: the transaction sets it from a callback.
  const pass = { refused: false };
  const result = await runUserDataTransaction(uid, (current) => {
    const edited = editGoalOpeningIn(
      current,
      goal.ledgerId,
      goal.id,
      edit,
      todayCalendarDay(),
      new Date(),
    );
    pass.refused = edited === undefined;
    return edited;
  });
  if (!result.committed || pass.refused) {
    throw new Error(
      `Savings goal ${goal.id}'s money already saved can no longer change`,
    );
  }
}

/**
 * Saves a goal's name and target, and moves it to another ledger when
 * `data.ledgerId` differs from its own. A moved goal goes last in the new
 * ledger's priorities and takes its unspent funding with it, as a transfer
 * out of the old ledger and in to the new one on the day of the move, all in
 * one write (`moveGoalWithFunding`), which also settles the deposits
 * earmarked for it; the old ledger keeps its history, and the goals left
 * behind close up. A goal with purchases can't move: their expenses stay in
 * its ledger. Nor can one whose ledger has a record the app can't read
 * (`UnreadableLedgerError`), since its funding would be wrong.
 */
export async function editSavingsGoal(
  uid: string,
  goal: Pick<BudgetLedgerSavingsGoal, "id" | "ledgerId">,
  data: EditSavingsGoalInput,
): Promise<void> {
  if (data.ledgerId === goal.ledgerId && data.openingAmount !== undefined) {
    await editGoalOpening(uid, goal, {
      name: data.name,
      openingAmount: data.openingAmount,
      targetAmount: data.targetAmount,
    });
    return;
  }
  if (data.ledgerId === goal.ledgerId) {
    // A transaction, not a plain update: a goal deleted or moved meanwhile
    // is refused, never written back as a half-written stub.
    await updateSavingsGoal(uid, goal.ledgerId, goal.id, {
      name: data.name,
      targetAmount: data.targetAmount,
    });
    return;
  }
  const movedAt = todayCalendarDay();
  const key = (path: string) => push(ref(db(), `users/${uid}/${path}`)).key;
  const tombstoneId = key(`budgetLedgerSavingsGoals/${goal.ledgerId}`);
  const transferOutId = key(`budgetLedgerTransactions/${goal.ledgerId}`);
  const transferInId = key(`budgetLedgerTransactions/${data.ledgerId}`);
  if (!tombstoneId || !transferOutId || !transferInId) {
    throw new Error("Failed to generate keys for the goal move");
  }
  let failure: GoalMoveRefusal | undefined;
  // One transaction over the user's data: the goal moves, and its funding
  // with it, all together or not at all. A purchase recorded meanwhile stops
  // the move.
  const result = await runUserDataTransaction(uid, (current) => {
    const moved = moveGoalWithFunding(current, {
      goalId: goal.id,
      movedAt,
      tombstoneId,
      transferOutId,
      transferInId,
      now: new Date(),
      fromLedgerId: goal.ledgerId,
      toLedgerId: data.ledgerId,
      name: data.name,
      targetAmount: data.targetAmount,
    });
    failure = moved.ok ? undefined : moved.reason;
    return moved.ok ? moved.data : undefined;
  });
  // A final pass that found nothing stored leaves `failure` from an earlier
  // pass: the user's data is gone, whatever that pass decided.
  if (result.committed && !result.snapshot.exists()) {
    throw new Error(`Savings goal ${goal.id} no longer exists`);
  }
  if (failure === "has-purchases") {
    throw new Error(`Savings goal ${goal.id} has purchases and can't move`);
  }
  if (failure === "is-budget") {
    throw new Error(`Savings goal ${goal.id} is a budget and can't move`);
  }
  if (failure === "unreadable-ledger") {
    throw new UnreadableLedgerError(goal.ledgerId);
  }
  if (!result.committed || failure === "missing") {
    throw new Error(`Savings goal ${goal.id} no longer exists`);
  }
}

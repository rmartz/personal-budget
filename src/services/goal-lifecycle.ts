import {
  editLedgerRecordIn,
  type LedgerRecordEdit,
} from "@/lib/budgets/budget-edit";
import { todayCalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { closeGoalAmong, reopenGoalAmong } from "@/lib/goal-closing";
import { deleteLedgerRecordIn } from "@/lib/goal-delete";
import { changeLedgerGoals } from "@/services/savings-goals";
import { runUserDataTransaction } from "@/services/user-data-transaction";

/**
 * Closes a goal without recording another purchase. Its unspent funding is
 * shared among the ledger's other records from today (see `closeGoalAmong`).
 * Refused for a goal that has closed or gone meanwhile.
 */
export async function closeGoal(
  uid: string,
  goal: BudgetLedgerSavingsGoal,
): Promise<void> {
  const saved = await changeLedgerGoals(uid, goal.ledgerId, (goals) =>
    closeGoalAmong(goals, goal.id, todayCalendarDay()),
  );
  if (!saved) {
    throw new Error(`Savings goal ${goal.id} is no longer open`);
  }
}

/**
 * Reopens a closed goal: it fills again from today (see `reopenGoalAmong`).
 * Its purchases and their expenses all stay, including one it closed on
 * with "Record and close goal". Refused for a goal that has reopened or gone
 * meanwhile.
 */
export async function reopenGoal(
  uid: string,
  goal: BudgetLedgerSavingsGoal,
): Promise<void> {
  const saved = await changeLedgerGoals(uid, goal.ledgerId, (goals) =>
    reopenGoalAmong(goals, goal.id, todayCalendarDay()),
  );
  if (!saved) throw new Error(`Savings goal ${goal.id} can't be reopened`);
}

/**
 * Deletes a ledger's goal or budget, and closes up the open goals'
 * priorities (`deleteLedgerRecordIn`), in one transaction over the user's
 * data, so what it checks and what it writes agree. A budget nothing was
 * spent from is removed as if it never existed (#1068): the replay shares
 * what it collected as though it had never been created, and its opening
 * stays free. Any other record is kept, hidden, as of today. Refused for a
 * record deleted already, so its deletion keeps its day.
 */
export async function deleteLedgerRecord(
  uid: string,
  ledgerId: string,
  id: string,
): Promise<void> {
  const today = todayCalendarDay();
  const now = new Date();
  const result = await runUserDataTransaction(uid, (current) =>
    deleteLedgerRecordIn(current, ledgerId, id, today, now),
  );
  if (!result.committed || !result.snapshot.exists()) {
    throw new Error(`Savings goal ${id} no longer exists`);
  }
}

/**
 * Edits a ledger's goal or budget from today on, in one transaction over
 * the user's data (`editLedgerRecordIn`). Lowering the cap or monthly
 * amount of a budget still new rewrites its history instead (#1068).
 */
export async function updateLedgerRecord(
  uid: string,
  ledgerId: string,
  id: string,
  edit: LedgerRecordEdit,
): Promise<void> {
  const today = todayCalendarDay();
  const now = new Date();
  const result = await runUserDataTransaction(uid, (current) =>
    editLedgerRecordIn(current, ledgerId, id, edit, today, now),
  );
  if (!result.committed || !result.snapshot.exists()) {
    throw new Error(`Savings goal ${id} no longer exists`);
  }
}

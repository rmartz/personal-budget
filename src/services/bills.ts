import { newBillRecord } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import {
  type BillInput,
  billInputAfterPaymentEdit,
  type NewBillInput,
} from "@/lib/bills/bill-input";
import { type CalendarDay, todayCalendarDay } from "@/lib/dates";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { writeDueBillPayments } from "@/services/due-bills";
import { createSavingsGoal } from "@/services/savings-goals";
import { runUserDataTransaction } from "@/services/user-data-transaction";

/**
 * Creates a Bill on a ledger (#1291) through `createSavingsGoal`, which
 * then has the server write its payments through the end of next month
 * (`writeDueBills`, the one writer of payments).
 */
export async function createBill(
  uid: string,
  ledgerId: string,
  input: NewBillInput,
): Promise<void> {
  await createSavingsGoal(
    uid,
    ledgerId,
    newBillRecord(input, todayCalendarDay()),
  );
}

/**
 * Edits a Bill from today on, with its payments that haven't posted and
 * haven't been edited (`editBillIn`). Refused for a Bill that has gone.
 */
export async function updateBill(
  uid: string,
  ledgerId: string,
  id: string,
  input: BillInput,
  followingFrom?: CalendarDay,
): Promise<void> {
  const today = todayCalendarDay();
  const result = await runUserDataTransaction(uid, (current) =>
    editBillIn(current, ledgerId, id, input, today, followingFrom),
  );
  if (!result.committed || !result.snapshot.exists()) {
    throw new Error(`Bill ${id} no longer exists`);
  }
  // A new schedule's payments are written now; if that fails, the next read
  // writes them, so the edit still stands.
  try {
    await writeDueBillPayments();
  } catch (error) {
    console.error(`Couldn't write the Bill's payments: ${String(error)}`);
  }
}

/**
 * After a Bill's payment `tx` is edited to `amount`: a varying Bill takes
 * the new actual as its amount (`billInputAfterPaymentEdit`), and its
 * payments after `tx` that the user hasn't edited follow it. Nothing for any
 * other edit. The payment's edit has saved by now, so a failure here is
 * logged, not thrown: the Bill keeps its old amount until it is edited.
 */
export async function followPaymentEdit(
  uid: string,
  ledgerId: string,
  tx: BudgetLedgerTransaction,
  amount: number,
  bills: readonly BudgetLedgerSavingsGoal[],
): Promise<void> {
  const bill = bills.find((b) => b.id === tx.goalId);
  const input =
    bill === undefined
      ? undefined
      : billInputAfterPaymentEdit(bill, tx, amount);
  if (bill === undefined || input === undefined) return;
  try {
    await updateBill(uid, ledgerId, bill.id, input, tx.date);
  } catch (error) {
    console.error(`Couldn't update the Bill's amount: ${String(error)}`);
  }
}

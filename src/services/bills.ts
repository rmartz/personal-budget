import { getDatabase, push, ref } from "firebase/database";

import { createBillIn } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import {
  type BillInput,
  billInputAfterPaymentEdit,
  type NewBillInput,
} from "@/lib/bills/bill-input";
import { todayCalendarDay } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { runUserDataTransaction } from "@/services/user-data-transaction";

/**
 * Creates a Bill on a ledger (#1291), with its payments through the end of
 * next month, in one transaction over the user's data (`createBillIn`).
 */
export async function createBill(
  uid: string,
  ledgerId: string,
  input: NewBillInput,
): Promise<void> {
  const id = push(
    ref(
      getDatabase(getClientApp()),
      `users/${uid}/budgetLedgerSavingsGoals/${ledgerId}`,
    ),
  ).key;
  if (!id) throw new Error("Failed to generate a Bill key");
  const today = todayCalendarDay();
  const now = new Date();
  const result = await runUserDataTransaction(uid, (current) =>
    createBillIn(current, ledgerId, id, input, today, now),
  );
  if (!result.committed) throw new Error("Failed to save the Bill");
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
): Promise<void> {
  const today = todayCalendarDay();
  const now = new Date();
  const result = await runUserDataTransaction(uid, (current) =>
    editBillIn(current, ledgerId, id, input, today, now),
  );
  if (!result.committed || !result.snapshot.exists()) {
    throw new Error(`Bill ${id} no longer exists`);
  }
}

/**
 * After a Bill's payment `tx` is edited to `amount`: a varying Bill takes
 * the new actual as its amount (`billInputAfterPaymentEdit`), which also
 * rewrites its later payments not yet edited. Nothing for any other edit.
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
  if (bill !== undefined && input !== undefined) {
    await updateBill(uid, ledgerId, bill.id, input);
  }
}

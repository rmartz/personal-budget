import { getDatabase, push, ref } from "firebase/database";

import { createBillIn } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import { todayCalendarDay } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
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

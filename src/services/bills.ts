import { newBillRecord } from "@/lib/bills/bill-create";
import { editBillIn } from "@/lib/bills/bill-edit";
import type { BillInput, NewBillInput } from "@/lib/bills/bill-input";
import { todayCalendarDay } from "@/lib/dates";
import { writeDueBillPayments } from "@/services/due-bills";
import { createSavingsGoal } from "@/services/savings-goals";
import { runUserDataTransaction } from "@/services/user-data-transaction";

/**
 * Creates a Bill on a ledger (#1291), first among its open records,
 * through `createSavingsGoal`, which then has the server write its payments through the end of next month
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
    // First among the Budgets (design section 6).
    { position: "first" },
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
): Promise<void> {
  const today = todayCalendarDay();
  const result = await runUserDataTransaction(uid, (current) =>
    editBillIn(current, ledgerId, id, input, today),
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

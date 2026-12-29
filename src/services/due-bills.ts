import type { BudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import { throwForFailedResponse } from "@/lib/http/request-refused-error";
import { fetchApi } from "@/services/api-fetch";

/**
 * Asks the server to write the Bills' due payments (`POST
 * /api/bills/due-payments`, #1291), so a Bill just saved shows its payments
 * straight away rather than at the next read.
 */
export async function writeDueBillPayments(): Promise<void> {
  const response = await fetchApi("/api/bills/due-payments", {
    method: "POST",
  });
  throwForFailedResponse(response, "Bill payments request");
}

/**
 * Writes a just-saved record's payments if it is a Bill
 * (`writeBillPaymentsAfterSave`). Called when a record is created.
 */
export async function writeSavedBillPayments(
  goal: Pick<BudgetLedgerSavingsGoal, "bill">,
): Promise<void> {
  if (goal.bill !== undefined) await writeBillPaymentsAfterSave();
}

/**
 * Writes the Bills' due payments after a Bill is saved. If that fails, the
 * next read writes them, so the save still stands. A flow that edits a Bill,
 * or moves its `nextDueOn` earlier, calls it; without it, that Bill gets its
 * payments at the next read.
 */
export async function writeBillPaymentsAfterSave(): Promise<void> {
  try {
    await writeDueBillPayments();
  } catch (error) {
    console.error(`Couldn't write the Bill's payments: ${String(error)}`);
  }
}

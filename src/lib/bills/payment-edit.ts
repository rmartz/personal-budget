import { editBillIn } from "@/lib/bills/bill-edit";
import {
  billInputAfterPaymentEdit,
  withPathWrites,
} from "@/lib/bills/bill-input";
import type { CalendarDay } from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { firebaseToBudgetLedgerSavingsGoal } from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";

/**
 * The user's data with Bill payment `tx` edited (#1291, design section 2):
 * each of `fields` set on it, or removed for `null`. When it is a varying
 * Bill's payment and its amount changes, the Bill takes the new amount as
 * its own from `today` on, and its payments after `tx` that the user hasn't
 * edited follow it (`billInputAfterPaymentEdit`, `editBillIn`), in the same
 * write. `undefined` when the payment is no longer stored.
 */
export function paymentEditIn(
  data: StoredUserData,
  tx: BudgetLedgerTransaction,
  fields: Record<string, unknown>,
  today: CalendarDay,
): StoredUserData | undefined {
  const { id, ledgerId } = tx;
  if (data.budgetLedgerTransactions?.[ledgerId]?.[id] === undefined) {
    return undefined;
  }
  const billId = tx.goalId;
  const storedBill =
    billId === undefined
      ? undefined
      : data.budgetLedgerSavingsGoals?.[ledgerId]?.[billId];
  const bill =
    billId === undefined || storedBill === undefined
      ? undefined
      : readOrReport(billId, () =>
          firebaseToBudgetLedgerSavingsGoal(billId, ledgerId, storedBill),
        );
  const amount = fields["amount"];
  const input =
    bill === undefined || typeof amount !== "number"
      ? undefined
      : billInputAfterPaymentEdit(bill, tx, amount);
  const withBill =
    bill === undefined || input === undefined
      ? data
      : (editBillIn(data, ledgerId, bill.id, input, today, tx.date) ?? data);
  return withPathWrites(
    withBill,
    Object.fromEntries(
      Object.entries(fields).map(([field, value]) => [
        `budgetLedgerTransactions/${ledgerId}/${id}/${field}`,
        value,
      ]),
    ),
  );
}

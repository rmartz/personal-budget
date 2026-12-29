import { editBillIn, paymentsFollowing } from "@/lib/bills/bill-edit";
import { billInputAfterPaymentEdit } from "@/lib/bills/bill-input";
import { type CalendarDay, isCalendarDay } from "@/lib/dates";
import { readOrReport } from "@/lib/firebase/read-or-report";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import {
  type BudgetLedgerSavingsGoal,
  firebaseToBudgetLedgerSavingsGoal,
} from "@/lib/firebase/schema/savings-goals";
import type { StoredUserData } from "@/lib/user-data";
import { ledgerTransactionsIn, withPathWrites } from "@/lib/user-data-paths";

/**
 * Whether a payment of `tx`'s Bill due after it already holds an actual
 * amount (no estimate mark, posted or not): the Bill's amount follows the
 * last actual (design section 2), so an older payment's edit leaves it. A
 * future payment saved at its estimate keeps the mark (`updateTransaction`).
 */
function hasLaterActual(
  transactions: readonly BudgetLedgerTransaction[],
  tx: BudgetLedgerTransaction,
): boolean {
  return transactions.some(
    (other) =>
      other.id !== tx.id &&
      other.goalId === tx.goalId &&
      other.billDueOn !== undefined &&
      tx.billDueOn !== undefined &&
      other.billDueOn > tx.billDueOn &&
      other.estimated !== true,
  );
}

/**
 * Whether editing the amount of Bill payment `tx` can change its Bill's
 * amount, so its later payments follow: a varying Bill's own payment with
 * no later actual. The one test both the save (`paymentEditIn`) and the
 * Edit dialog's note read; the save also needs a new amount
 * (`billInputAfterPaymentEdit`).
 */
export function laterPaymentsFollow(
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal | undefined,
  transactions: readonly BudgetLedgerTransaction[],
): boolean {
  return (
    bill !== undefined &&
    tx.goalId === bill.id &&
    tx.billDueOn !== undefined &&
    bill.bill !== undefined &&
    bill.bill.isFixed !== true &&
    !hasLaterActual(transactions, tx)
  );
}

/**
 * `transactions`, a ledger's, as saving Bill payment `tx` with `change`
 * leaves the others (`paymentEditIn`): the later payments that follow it are
 * at its new amount. `tx` itself is left as given. Unchanged when `bill`
 * isn't the varying Bill it is a payment of.
 */
export function transactionsAfterPaymentEdit(
  transactions: BudgetLedgerTransaction[],
  tx: BudgetLedgerTransaction,
  bill: BudgetLedgerSavingsGoal | undefined,
  change: Pick<BudgetLedgerTransaction, "amount" | "date">,
  today: CalendarDay,
): BudgetLedgerTransaction[] {
  if (
    bill === undefined ||
    !laterPaymentsFollow(tx, bill, transactions) ||
    billInputAfterPaymentEdit(bill, tx, change.amount) === undefined
  ) {
    return transactions;
  }
  const followers = new Set(
    paymentsFollowing(bill, transactions, followingFrom(tx, change), today),
  );
  return transactions.map((other) =>
    followers.has(other) ? { ...other, amount: change.amount } : other,
  );
}

/**
 * The user's data with Bill payment `tx` edited (#1291, design section 2):
 * each of `fields` set on it, or removed for `null`. When it is a varying
 * Bill's payment, its amount changes and no later payment holds an actual
 * yet, the Bill takes the new amount as its own from `today` on, and its
 * payments after `tx` that the user hasn't edited follow it
 * (`billInputAfterPaymentEdit`, `editBillIn`), in the same write.
 * `undefined` when the payment is no longer stored.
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
    bill === undefined ||
    typeof amount !== "number" ||
    !laterPaymentsFollow(
      tx,
      bill,
      ledgerTransactionsIn(data, ledgerId).transactions,
    )
      ? undefined
      : billInputAfterPaymentEdit(bill, tx, amount);
  const withBill =
    bill === undefined || input === undefined
      ? data
      : (editBillIn(
          data,
          ledgerId,
          bill.id,
          input,
          today,
          followingFrom(tx, fields),
        ) ?? data);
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

/**
 * The day after which the Bill's other payments follow an edit of `tx`: the
 * later of its day before and after the edit, so only later payments follow
 * when the same edit moves it later.
 */
function followingFrom(
  tx: BudgetLedgerTransaction,
  { date }: { date?: unknown },
): CalendarDay {
  return typeof date === "string" && isCalendarDay(date) && date > tx.date
    ? date
    : tx.date;
}

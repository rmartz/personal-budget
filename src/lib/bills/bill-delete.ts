/**
 * What deleting a Bill does beyond deleting any Budget (#1291): its
 * payments written ahead (design section 2) go with it, so none posts once
 * it is gone. Payments already posted stay, as a Budget's spending does.
 */
import { ledgerTransactionsIn, withPathWrites } from "@/lib/bills/bill-input";
import { isPaymentOf } from "@/lib/bills/bill-row";
import type { CalendarDay } from "@/lib/dates";
import type { StoredUserData } from "@/lib/user-data";

/** `data` without the payments of Bill `id` dated after `today`. */
export function withoutUpcomingPaymentsOf(
  data: StoredUserData,
  ledgerId: string,
  id: string,
  today: CalendarDay,
): StoredUserData {
  const { transactions } = ledgerTransactionsIn(data, ledgerId);
  const removals = transactions
    .filter((tx) => isPaymentOf(tx, id) && tx.date > today)
    .map((tx): [string, null] => [
      `budgetLedgerTransactions/${ledgerId}/${tx.id}`,
      null,
    ]);
  return removals.length === 0
    ? data
    : withPathWrites(data, Object.fromEntries(removals));
}

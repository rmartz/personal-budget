import { get, getDatabase, ref } from "firebase/database";

import type { CalendarDay } from "@/lib/calendar-day";
import { calendarDayMonth } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { isStartingBalanceLocked } from "@/lib/ledgers/starting-balance";

/**
 * Throws if `tx` is a starting balance whose month has closed
 * (`isStartingBalanceLocked`, #849), checking the server's closed snapshot
 * for that month as well as the clock, or if an edit would move it to
 * `newDate` in another month, which could rewrite a closed month or keep it
 * open past its own. Any other transaction passes without a read. The check
 * runs before the write, not in one transaction with it: a month closing in
 * between is not caught, as the window is a moment at a month's end.
 */
export async function assertStartingBalanceEditable(
  uid: string,
  tx: Pick<BudgetLedgerTransaction, "date" | "kind">,
  newDate: CalendarDay = tx.date,
): Promise<void> {
  if (tx.kind !== "startingBalance") return;
  if (calendarDayMonth(newDate) !== calendarDayMonth(tx.date)) {
    throw new Error(
      "A starting balance can only be re-dated within its own month",
    );
  }
  const closed = await get(
    ref(
      getDatabase(getClientApp()),
      `users/${uid}/reconciliations/${calendarDayMonth(tx.date)}/closed`,
    ),
  );
  if (isStartingBalanceLocked(tx, new Date(), closed.exists())) {
    throw new Error(
      "A starting balance can't change once the month it is dated in has closed",
    );
  }
}

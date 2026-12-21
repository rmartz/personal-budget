import { get, getDatabase, ref } from "firebase/database";

import { calendarDayMonth } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { isStartingBalanceLocked } from "@/lib/ledgers/starting-balance";

/**
 * Throws if `tx` is a starting balance whose month has closed
 * (`isStartingBalanceLocked`, #849), checking the server's closed snapshot
 * for that month as well as the clock. Any other transaction passes without
 * a read.
 */
export async function assertStartingBalanceEditable(
  uid: string,
  tx: Pick<BudgetLedgerTransaction, "date" | "kind">,
): Promise<void> {
  if (tx.kind !== "startingBalance") return;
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

import { get, getDatabase, ref } from "firebase/database";

import { calendarDayMonth } from "@/lib/dates";
import { getClientApp } from "@/lib/firebase/client";
import { readOrReport } from "@/lib/firebase/read-or-report";
import { firebaseToBudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import {
  editableStartingPartsOf,
  startingDayOf,
  type StartingParts,
} from "@/lib/ledgers/starting-balance";

/**
 * A ledger's starting balance parts while they can still change (#849), for
 * Edit ledger, wherever it opens: one read
 * of the record keyed by the ledger's own id, where a starting balance is
 * always stored, and one of its month's closed snapshot. Undefined once
 * that month has closed, as
 * `editableStartingPartsOf` decides; a record that can't be read counts as
 * none.
 */
export async function loadEditableStartingParts(
  uid: string,
  ledger: Pick<BudgetLedger, "createdOn" | "id">,
): Promise<StartingParts | undefined> {
  const db = getDatabase(getClientApp());
  const snapshot = await get(
    ref(db, `users/${uid}/budgetLedgerTransactions/${ledger.id}/${ledger.id}`),
  );
  const stored = snapshot.exists()
    ? readOrReport(ledger.id, () =>
        firebaseToBudgetLedgerTransaction(ledger.id, ledger.id, snapshot.val()),
      )
    : undefined;
  const day = startingDayOf(ledger, stored);
  // The server closes months by its own clock, so its closed snapshot for
  // the month counts as well as this device's clock.
  const closed =
    day !== undefined &&
    (
      await get(
        ref(db, `users/${uid}/reconciliations/${calendarDayMonth(day)}/closed`),
      )
    ).exists();
  return editableStartingPartsOf(
    ledger,
    stored !== undefined ? [stored] : [],
    new Date(),
    closed,
  );
}

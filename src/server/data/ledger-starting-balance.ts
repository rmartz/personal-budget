import { calendarDayMonth } from "@/lib/dates";
import { getAdminDatabase } from "@/lib/firebase/admin";
import {
  budgetLedgerTransactionToFirebase,
  firebaseToBudgetLedgerTransaction,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import type { BudgetLedger } from "@/lib/firebase/schema/budget-ledgers";
import { readCollection } from "@/lib/firebase/schema/parse-collection";
import {
  isStartingBalanceOpen,
  startingBalanceIn,
  startingBalanceOf,
  startingDayOf,
} from "@/lib/ledgers/starting-balance";

/** Refused: the month a ledger's starting balance belongs to has closed. */
export class StartingBalanceClosedError extends Error {
  constructor() {
    super(
      "A ledger's starting balance can be set only during the month the ledger was created",
    );
  }
}

/**
 * The writes, under `users/{uid}`, that set a ledger's starting balance to
 * new cash and invested parts (#849), through Edit ledger, the only way it
 * changes. An existing one keeps its day, order and creation time; both
 * parts $0 removes it; one is added, if there is none, on the ledger's
 * creation day, before anything else that day, keyed by the ledger's id.
 * Throws `StartingBalanceClosedError` once that day's month has closed
 * (`isStartingBalanceOpen`, which also reads the server's closed snapshot),
 * or when the day isn't known.
 */
export async function startingBalanceUpdates(
  uid: string,
  ledger: BudgetLedger,
  parts: { startingCash: number; startingInvested: number },
): Promise<Record<string, unknown>> {
  const stored = await getAdminDatabase()
    .ref(`users/${uid}/budgetLedgerTransactions/${ledger.id}`)
    .get();
  // A skipped record could hold the day's first order key, or be the
  // starting balance itself, so nothing is written past one.
  const { hasUnreadable, records: transactions } = readCollection(
    `budgetLedgerTransactions/${ledger.id}`,
    stored.val() ?? {},
    (id, entry) => firebaseToBudgetLedgerTransaction(id, ledger.id, entry),
  );
  if (hasUnreadable) {
    throw new Error(
      `Ledger ${ledger.id} has a transaction that can't be read, so its starting balance can't be set`,
    );
  }
  const current = startingBalanceIn(transactions);
  const day = startingDayOf(ledger, current);
  const closed =
    day !== undefined &&
    (
      await getAdminDatabase()
        .ref(`users/${uid}/reconciliations/${calendarDayMonth(day)}/closed`)
        .get()
    ).exists();
  if (!isStartingBalanceOpen(day, new Date(), closed)) {
    throw new StartingBalanceClosedError();
  }
  const path = `budgetLedgerTransactions/${ledger.id}/${current?.id ?? ledger.id}`;
  const firstOrderOnDay = transactions
    .filter((tx) => tx.date === day)
    .map((tx) => tx.order)
    .sort()[0];
  const next = startingBalanceOf(
    { ...parts, startedOn: current?.date ?? day },
    firstOrderOnDay,
  );
  if (next === undefined) return { [path]: null };
  return {
    [path]: budgetLedgerTransactionToFirebase(
      current !== undefined
        ? { ...next, createdAt: current.createdAt, order: current.order }
        : next,
    ),
  };
}

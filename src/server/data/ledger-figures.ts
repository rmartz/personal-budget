import { postedThroughDay } from "@/lib/dates";
import {
  calculateLedgerMonthFigures,
  type LedgerMonthFigures,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";
import { listLedgerRecords } from "@/server/data/ledgers";
import { listAllTransactions } from "@/server/data/transactions";

/**
 * Every ledger's cash and investment portions at the end of a month, plus that
 * month's investment target, from one read of the ledgers and one of all their
 * transactions. Shared by the HTTP endpoint (UI) and, later, MCP tools.
 * Reads ledger records with `listLedgerRecords`, never `listLedgers`, so
 * derived ledger fields can never add a second transactions read.
 *
 * Empty while no ledger has a transaction dated by the month's end. A ledger
 * nobody has used, such as the default one, says nothing about how much to
 * invest: counted, it would make all the user's holdings look like a gain to
 * sell. A ledger that was used and spent down to zero does count.
 *
 * The current month counts transactions posted by `now` (`postedThroughDay`):
 * a scheduled one counts from its date (#1157). A month that has ended is
 * cut at its end, as before.
 */
export async function listLedgerMonthFigures(
  uid: string,
  bounds: MonthBounds,
  now: Date = new Date(),
): Promise<LedgerMonthFigures[]> {
  const [ledgers, transactions] = await Promise.all([
    listLedgerRecords(uid),
    listAllTransactions(uid),
  ]);
  const postedThrough = postedThroughDay(now);
  const ledgerIds = new Set(ledgers.map((ledger) => ledger.id));
  const hasBeenUsed = transactions.some(
    (tx) =>
      ledgerIds.has(tx.ledgerId) &&
      tx.date < bounds.end &&
      tx.date <= postedThrough,
  );
  if (!hasBeenUsed) return [];
  return ledgers.map((ledger) =>
    calculateLedgerMonthFigures({
      bounds,
      ledger,
      postedThrough,
      transactions: transactions.filter((tx) => tx.ledgerId === ledger.id),
    }),
  );
}

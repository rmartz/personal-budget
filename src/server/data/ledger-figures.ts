import {
  calculateLedgerMonthFigures,
  type LedgerMonthFigures,
  type MonthBounds,
} from "@/lib/reconciliation/ledger-month-figures";

import { listLedgers } from "./ledgers";
import { listAllTransactions } from "./transactions";

/**
 * Every ledger's cash and investment portions at the end of a month, plus that
 * month's investment target, from one read of the ledgers and one of all their
 * transactions. Shared by the HTTP endpoint (UI) and, later, MCP tools.
 */
export async function listLedgerMonthFigures(
  uid: string,
  bounds: MonthBounds,
): Promise<LedgerMonthFigures[]> {
  const [ledgers, transactions] = await Promise.all([
    listLedgers(uid),
    listAllTransactions(uid),
  ]);
  return ledgers.map((ledger) =>
    calculateLedgerMonthFigures({
      bounds,
      ledger,
      transactions: transactions.filter((tx) => tx.ledgerId === ledger.id),
    }),
  );
}

import type { CalendarDay } from "@/lib/dates";
import {
  type CashCapChange,
  cashCapChanges,
  cashCapOn,
  type LedgerCashCaps,
} from "@/lib/ledgers/cash-cap";

/** The cash cap a ledger's history opens with, on the day it opens. */
export interface OpeningCashCap {
  day: CalendarDay;
  cashCap: number;
}

/** A ledger's cash caps as its history shows them. */
export interface CashCapHistory {
  /** The cap in force when the history starts, shown on its opening row. */
  opening?: OpeningCashCap;
  /** The cap changes after that, each a row of its own. */
  changes: CashCapChange[];
}

interface HistoryLedger extends LedgerCashCaps {
  createdOn?: CalendarDay | undefined;
}

interface HistoryTransaction {
  date: CalendarDay;
  kind?: string | undefined;
}

/**
 * The day a ledger's history starts: its starting balance's day, else the
 * day it was created. Undefined when a transaction comes before that day, or
 * on an older ledger with neither, whose history then keeps every change.
 */
function openingDayOf(
  ledger: HistoryLedger,
  transactions: readonly HistoryTransaction[],
): CalendarDay | undefined {
  const start = transactions.find((tx) => tx.kind === "startingBalance");
  if (start !== undefined) return start.date;
  const day = ledger.createdOn;
  if (day === undefined) return undefined;
  return transactions.some((tx) => tx.date < day) ? undefined : day;
}

/**
 * The ledger's cash caps for its history (#1161). The cap it starts with,
 * whether it was created with it or set on the day its history starts, is
 * part of the opening row rather than a "changed" row of its own; later
 * changes stay rows of their own.
 */
export function cashCapHistory(
  ledger: HistoryLedger,
  transactions: readonly HistoryTransaction[],
): CashCapHistory {
  const changes = cashCapChanges(ledger);
  const day = openingDayOf(ledger, transactions);
  if (day === undefined) return { changes };
  const cashCap = cashCapOn(ledger, day);
  const later = changes.filter((change) => change.day > day);
  return cashCap === undefined
    ? { changes: later }
    : { changes: later, opening: { cashCap, day } };
}

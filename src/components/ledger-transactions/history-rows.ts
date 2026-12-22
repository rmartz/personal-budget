import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";
import type { OpeningCashCap } from "@/lib/ledgers/cash-cap-history";

/**
 * A row of a ledger's transaction history: a transaction, a cap change, or
 * the cap the history opens with when no starting balance opens it (#1161).
 */
export type LedgerHistoryRow<T> =
  | { kind: "cashCapChange"; change: CashCapChange }
  | { kind: "openingCashCap"; opening: OpeningCashCap }
  | { kind: "transaction"; transaction: T };

/**
 * A ledger's transactions oldest first with its cash cap changes merged in by
 * day. A change goes ahead of the transactions on its day: it applies to that
 * whole day, every transaction on it included. Changes before the first
 * transaction or after the last keep their place in day order. `transactions`
 * must be oldest first (`computeRunningBalances` gives them so); `changes` may
 * come in any order. The list shows these rows reversed
 * (`groupByMonthNewestFirst`), so a change sits below the rows it governs.
 * `opening`, when given, is the oldest row: the history starts with it.
 */
export function withCashCapChanges<T extends { date: CalendarDay }>(
  transactions: T[],
  unsortedChanges: CashCapChange[],
  opening?: OpeningCashCap,
): LedgerHistoryRow<T>[] {
  const changes = unsortedChanges.toSorted((a, b) =>
    a.day < b.day ? -1 : a.day > b.day ? 1 : 0,
  );
  const rows: LedgerHistoryRow<T>[] =
    opening === undefined ? [] : [{ kind: "openingCashCap", opening }];
  let next = 0;
  for (const transaction of transactions) {
    let change = changes[next];
    while (change !== undefined && change.day <= transaction.date) {
      rows.push({ kind: "cashCapChange", change });
      next += 1;
      change = changes[next];
    }
    rows.push({ kind: "transaction", transaction });
  }
  for (const change of changes.slice(next)) {
    rows.push({ kind: "cashCapChange", change });
  }
  return rows;
}

/** A month of a ledger's history, as a `YYYY-MM` month and its rows. */
export interface LedgerHistoryMonth<T> {
  month: string;
  rows: LedgerHistoryRow<T>[];
}

function rowDay<T extends { date: CalendarDay }>(row: LedgerHistoryRow<T>) {
  switch (row.kind) {
    case "cashCapChange":
      return row.change.day;
    case "openingCashCap":
      return row.opening.day;
    case "transaction":
      return row.transaction.date;
  }
}

/**
 * History rows newest first, grouped by month. `rows` must be oldest first,
 * as `withCashCapChanges` gives them. Reversing keeps each cap change below
 * the transactions it governs, which now sit above it. Only months with a
 * row appear, so a quiet month leaves no empty group.
 */
export function groupByMonthNewestFirst<T extends { date: CalendarDay }>(
  rows: LedgerHistoryRow<T>[],
): LedgerHistoryMonth<T>[] {
  const months: LedgerHistoryMonth<T>[] = [];
  for (const row of rows.toReversed()) {
    const month = calendarDayMonth(rowDay(row));
    const current = months.at(-1);
    if (current?.month === month) {
      current.rows.push(row);
    } else {
      months.push({ month, rows: [row] });
    }
  }
  return months;
}

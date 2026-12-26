import { type CalendarDay, calendarDayMonth } from "@/lib/dates";
import { type CashCapChange, cashCapChange } from "@/lib/ledgers/cash-cap";
import type {
  CashCapHistoryEntry,
  OpeningCashCap,
} from "@/lib/ledgers/cash-cap-history";

/**
 * A row of a ledger's transaction history: a transaction, or a cap row: a
 * change, or the cap the history opens with when no starting balance opens
 * it (#1161).
 */
export type LedgerHistoryRow<T> =
  | { kind: "cashCapChange"; change: CashCapHistoryEntry }
  | { kind: "transaction"; transaction: T };

function capBefore(change: CashCapChange) {
  return change.kind === "set" ? undefined : change.previousCashCap;
}

function capAfter(change: CashCapChange) {
  return change.kind === "removed" ? undefined : change.cashCap;
}

function takesEffectBy(change: CashCapChange | undefined, day: CalendarDay) {
  return change !== undefined && change.day <= day;
}

/**
 * Back-to-back cap changes, with no transaction between them, as the one
 * change they make together: from the cap before the first to the cap after
 * the last, on the last one's day. None when they end where they began. A
 * month boundary parts them, so each month keeps the change that left its
 * cap as it ended, which its month figures report. Display only: the stored
 * changes stay as they are.
 */
function mergedRun(run: CashCapChange[]): CashCapChange[] {
  const first = run[0];
  const last = run.at(-1);
  if (first === undefined || last === undefined) return [];
  const month = calendarDayMonth(first.day);
  const later = run.findIndex(
    (change) => calendarDayMonth(change.day) !== month,
  );
  if (later !== -1) {
    return [...mergedRun(run.slice(0, later)), ...mergedRun(run.slice(later))];
  }
  return cashCapChange(last.day, capBefore(first), capAfter(last));
}

/**
 * A ledger's transactions oldest first with its cash cap changes merged in by
 * day. A change goes ahead of the transactions on its day: it applies to that
 * whole day, every transaction on it included. Changes before the first
 * transaction or after the last keep their place in day order. Changes in a
 * month with no transaction between them show as one (`mergedRun`).
 * `transactions` must be oldest first (`computeRunningBalances` gives them
 * so); `changes` may come in any order. The list shows these rows reversed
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
    opening === undefined
      ? []
      : [{ kind: "cashCapChange", change: { ...opening, kind: "opening" } }];
  function pushRun(run: CashCapChange[]) {
    for (const change of mergedRun(run)) {
      rows.push({ kind: "cashCapChange", change });
    }
  }
  let next = 0;
  for (const transaction of transactions) {
    const start = next;
    while (takesEffectBy(changes[next], transaction.date)) {
      next += 1;
    }
    pushRun(changes.slice(start, next));
    rows.push({ kind: "transaction", transaction });
  }
  pushRun(changes.slice(next));
  return rows;
}

/** A month of a ledger's history, as a `YYYY-MM` month and its rows. */
export interface LedgerHistoryMonth<T> {
  month: string;
  rows: LedgerHistoryRow<T>[];
}

function rowDay<T extends { date: CalendarDay }>(row: LedgerHistoryRow<T>) {
  return row.kind === "cashCapChange" ? row.change.day : row.transaction.date;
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

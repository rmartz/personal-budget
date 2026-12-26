"use client";

import { CashCapChangeRow } from "@/components/ledger-transactions/CashCapChangeRow";
import type { LedgerHistoryMonth } from "@/components/ledger-transactions/history-rows";
import {
  LedgerTransactionRow,
  type LedgerTransactionRowData,
} from "@/components/ledger-transactions/LedgerTransactionRow";
import { MonthHeaderRow } from "@/components/ledger-transactions/MonthHeaderRow";
import type { SwipeOpenRowProps } from "@/components/swipe-reveal/SwipeReveal";
import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import { isPosted } from "@/lib/ledgers/scheduled";

export interface LedgerHistoryMonthRowsProps {
  history: LedgerHistoryMonth<LedgerTransactionRowData>;
  /** How many columns the transaction table has. */
  columnCount: number;
  /** The starting balance that shows the opening cash cap, if one does. */
  startId: string | undefined;
  openingCashCap: number | undefined;
  /** The browser's today: a transaction dated after it is Scheduled (#1157). */
  postedThrough: CalendarDay;
  onDelete: (row: LedgerTransactionRowData) => void;
  onEdit?: ((transaction: BudgetLedgerTransaction) => void) | undefined;
  /** A transaction's swipe state, by its id, kept by the whole history. */
  swipeRow?: ((id: string) => SwipeOpenRowProps) | undefined;
}

/**
 * One month of `LedgerTransactionListView`'s history, as its own row group:
 * the month's marker, then its transactions and cap rows, newest first.
 */
export function LedgerHistoryMonthRows({
  history,
  columnCount,
  startId,
  openingCashCap,
  postedThrough,
  onDelete,
  onEdit,
  swipeRow,
}: LedgerHistoryMonthRowsProps) {
  return (
    <tbody>
      <MonthHeaderRow columnCount={columnCount} month={history.month} />
      {history.rows.map((row) =>
        row.kind === "cashCapChange" ? (
          <CashCapChangeRow
            key={`cash-cap-${row.change.kind}-${row.change.day}`}
            change={row.change}
            columnCount={columnCount}
          />
        ) : (
          <LedgerTransactionRow
            key={row.transaction.id}
            transaction={row.transaction}
            isScheduled={!isPosted(row.transaction, postedThrough)}
            openingCashCap={
              row.transaction.id === startId ? openingCashCap : undefined
            }
            onDelete={onDelete}
            onEdit={onEdit}
            swipe={swipeRow?.(row.transaction.id)}
          />
        ),
      )}
    </tbody>
  );
}

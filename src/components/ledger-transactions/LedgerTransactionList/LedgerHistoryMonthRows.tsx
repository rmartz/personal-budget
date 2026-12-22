"use client";

import { CashCapChangeRow } from "@/components/ledger-transactions/CashCapChangeRow";
import type { LedgerHistoryMonth } from "@/components/ledger-transactions/history-rows";
import {
  LedgerTransactionRow,
  type LedgerTransactionRowData,
} from "@/components/ledger-transactions/LedgerTransactionRow";
import { MonthHeaderRow } from "@/components/ledger-transactions/MonthHeaderRow";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";

export interface LedgerHistoryMonthRowsProps {
  history: LedgerHistoryMonth<LedgerTransactionRowData>;
  /** How many columns the transaction table has. */
  columnCount: number;
  /** The starting balance that shows the opening cash cap, if one does. */
  startId: string | undefined;
  openingCashCap: number | undefined;
  onDelete: (row: LedgerTransactionRowData) => void;
  onEdit?: ((transaction: BudgetLedgerTransaction) => void) | undefined;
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
  onDelete,
  onEdit,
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
            openingCashCap={
              row.transaction.id === startId ? openingCashCap : undefined
            }
            onDelete={onDelete}
            onEdit={onEdit}
          />
        ),
      )}
    </tbody>
  );
}

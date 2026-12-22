"use client";

import { useState } from "react";

import { CashCapChangeRow } from "@/components/ledger-transactions/CashCapChangeRow";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { DeleteTransactionDialog } from "@/components/ledger-transactions/DeleteTransactionDialog";
import {
  groupByMonthNewestFirst,
  withCashCapChanges,
} from "@/components/ledger-transactions/history-rows";
import {
  type ClosedGoal,
  deleteDialogPropsOf,
  transactionRowsOf,
} from "@/components/ledger-transactions/LedgerTransactionList/transaction-rows";
import {
  LedgerTransactionRow,
  type LedgerTransactionRowData,
} from "@/components/ledger-transactions/LedgerTransactionRow";
import { MonthHeaderRow } from "@/components/ledger-transactions/MonthHeaderRow";
import { PINNED_ACTIONS_CELL } from "@/components/ledger-transactions/pinned-actions";
import { HOVER_ROW_ACTIONS_CELL } from "@/components/row-actions/hover-row-actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";
import type { OpeningCashCap } from "@/lib/ledgers/cash-cap-history";
import type { ClosedGoalPurchaseDelete } from "@/lib/transaction-delete";
import { cn } from "@/lib/utils";

export interface LedgerTransactionListViewProps {
  /**
   * The names of the ledger's goals, open and closed, keyed by goal id. Leave it out
   * until the goals have loaded: a goal missing from it is taken as deleted.
   */
  goalNames?: Partial<Record<string, string>>;
  /** The ledger's budgets, deleted ones too: their spending is marked as such. */
  budgetIds?: ReadonlySet<string>;
  /**
   * The ledger's closed goals, keyed by goal id: deleting one's purchase
   * asks what becomes of the goal.
   */
  closedGoals?: Partial<Record<string, ClosedGoal>>;
  /** The ledger's cash cap changes in day order, each shown as a row on its day. */
  cashCapChanges?: CashCapChange[];
  /**
   * The cap the history opens with (`cashCapHistory`, #1161): shown on the
   * starting balance of its day, else as the history's first row.
   */
  openingCashCap?: OpeningCashCap;
  ledgerName: string;
  transactions: BudgetLedgerTransaction[];
  isLoading: boolean;
  onAddExpense: () => void;
  onAddDeposit?: () => void;
  onDeleteTransaction: (
    id: string,
    closedGoal?: ClosedGoalPurchaseDelete,
  ) => void;
  onEditTransaction?: (transaction: BudgetLedgerTransaction) => void;
}

/** Date, type, description, amount, balance and actions. */
const COLUMN_COUNT = 6;

/**
 * How many months of history show at first, and how many more each "Show
 * earlier months" adds (#870). Months with no rows don't count.
 */
export const LEDGER_HISTORY_MONTHS_PER_PAGE = 3;

export function LedgerTransactionListView({
  goalNames,
  budgetIds,
  closedGoals,
  cashCapChanges = [],
  openingCashCap,
  ledgerName,
  transactions,
  isLoading,
  onAddExpense,
  onAddDeposit,
  onDeleteTransaction,
  onEditTransaction,
}: LedgerTransactionListViewProps) {
  const rows = transactionRowsOf(transactions, goalNames, budgetIds);
  const startId = rows.find(
    (row) => row.kind === "startingBalance" && row.date === openingCashCap?.day,
  )?.id;
  const months = groupByMonthNewestFirst(
    withCashCapChanges(
      rows,
      cashCapChanges,
      startId === undefined ? openingCashCap : undefined,
    ),
  );
  const [monthsShown, setMonthsShown] = useState(
    LEDGER_HISTORY_MONTHS_PER_PAGE,
  );
  // Kept once the dialog closes, so its text holds while it animates out.
  const [deleteTarget, setDeleteTarget] = useState<LedgerTransactionRowData>();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  function handleDeleteClick(row: LedgerTransactionRowData) {
    setDeleteTarget(row);
    setIsDeleteOpen(true);
  }

  function handleDeleteConfirm(closedGoal?: ClosedGoalPurchaseDelete) {
    if (deleteTarget !== undefined) {
      onDeleteTransaction(deleteTarget.id, closedGoal);
    }
    setIsDeleteOpen(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
            {ledgerName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {LEDGER_TRANSACTION_LIST_COPY.title}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onAddDeposit !== undefined && (
            <Button variant="outline" onClick={onAddDeposit}>
              {LEDGER_TRANSACTION_LIST_COPY.addDepositButton}
            </Button>
          )}
          <Button onClick={onAddExpense}>
            {LEDGER_TRANSACTION_LIST_COPY.addExpenseButton}
          </Button>
        </div>
      </div>

      {isLoading ? (
        <Card>
          <div className="flex flex-col gap-2 p-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </Card>
      ) : transactions.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {LEDGER_TRANSACTION_LIST_COPY.emptyStateMessage}
        </p>
      ) : (
        // On a phone the card is narrower than the table. The actions column
        // stays pinned to the card's right edge, so edit and delete show
        // without scrolling (#850). The card is a size container, so that
        // column's styles follow the card's width, not the viewport's.
        <Card className="@container overflow-hidden">
          {/* relative keeps the sr-only header, which is absolutely positioned,
              inside the scroll area; otherwise it widens the page. */}
          <div className="relative overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/50 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="px-4 py-3">
                    {LEDGER_TRANSACTION_LIST_COPY.columnDate}
                  </th>
                  <th className="px-4 py-3">
                    {LEDGER_TRANSACTION_LIST_COPY.columnType}
                  </th>
                  <th className="px-4 py-3">
                    {LEDGER_TRANSACTION_LIST_COPY.columnDescription}
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">
                    {LEDGER_TRANSACTION_LIST_COPY.columnAmount}
                  </th>
                  <th className="whitespace-nowrap px-4 py-3 text-right">
                    {LEDGER_TRANSACTION_LIST_COPY.columnBalance}
                  </th>
                  {/* The row's half-muted tint, but opaque, so scrolled headings
                      don't show through. */}
                  <th
                    className={cn(
                      PINNED_ACTIONS_CELL,
                      "bg-[color-mix(in_srgb,var(--muted),var(--card))]",
                      HOVER_ROW_ACTIONS_CELL,
                    )}
                  >
                    <span className="sr-only">
                      {LEDGER_TRANSACTION_LIST_COPY.columnActions}
                    </span>
                  </th>
                </tr>
              </thead>
              {/* Newest first, each month its own row group (#870). */}
              {months
                .slice(0, monthsShown)
                .map(({ month, rows: monthRows }) => (
                  <tbody key={month}>
                    <MonthHeaderRow columnCount={COLUMN_COUNT} month={month} />
                    {monthRows.map((row) =>
                      row.kind === "cashCapChange" ? (
                        <CashCapChangeRow
                          key={`cash-cap-${row.change.day}`}
                          change={row.change}
                          columnCount={COLUMN_COUNT}
                        />
                      ) : row.kind === "openingCashCap" ? (
                        <CashCapChangeRow
                          key="cash-cap-opening"
                          change={{ ...row.opening, kind: "opening" }}
                          columnCount={COLUMN_COUNT}
                        />
                      ) : (
                        <LedgerTransactionRow
                          key={row.transaction.id}
                          transaction={row.transaction}
                          openingCashCap={
                            row.transaction.id === startId
                              ? openingCashCap?.cashCap
                              : undefined
                          }
                          onDelete={handleDeleteClick}
                          onEdit={onEditTransaction}
                        />
                      ),
                    )}
                  </tbody>
                ))}
            </table>
          </div>
        </Card>
      )}

      {/* Cap changes alone never page: with no transactions the list shows
          its empty state. */}
      {!isLoading && transactions.length > 0 && months.length > monthsShown && (
        <Button
          className="self-center"
          variant="outline"
          onClick={() => {
            setMonthsShown(monthsShown + LEDGER_HISTORY_MONTHS_PER_PAGE);
          }}
        >
          {LEDGER_TRANSACTION_LIST_COPY.showEarlierMonthsButton}
        </Button>
      )}

      <DeleteTransactionDialog
        {...deleteDialogPropsOf(deleteTarget, closedGoals)}
        open={isDeleteOpen}
        onConfirm={handleDeleteConfirm}
        onOpenChange={setIsDeleteOpen}
      />
    </div>
  );
}

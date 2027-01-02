"use client";

import { useState } from "react";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import { DeleteTransactionDialog } from "@/components/ledger-transactions/DeleteTransactionDialog";
import {
  groupByMonthNewestFirst,
  withCashCapChanges,
} from "@/components/ledger-transactions/history-rows";
import { LedgerHistoryMonthRows } from "@/components/ledger-transactions/LedgerTransactionList/LedgerHistoryMonthRows";
import { LedgerTransactionTableHead } from "@/components/ledger-transactions/LedgerTransactionList/LedgerTransactionTableHead";
import {
  type ClosedGoal,
  deleteDialogPropsOf,
  transactionRowsOf,
} from "@/components/ledger-transactions/LedgerTransactionList/transaction-rows";
import type { LedgerTransactionRowData } from "@/components/ledger-transactions/LedgerTransactionRow";
import { useSwipeOpenRow } from "@/components/swipe-reveal/SwipeReveal";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { CalendarDay } from "@/lib/calendar-day";
import type { BudgetLedgerTransaction } from "@/lib/firebase/schema/budget-ledger-transactions";
import type { CashCapChange } from "@/lib/ledgers/cash-cap";
import type { OpeningCashCap } from "@/lib/ledgers/cash-cap-history";
import type { ClosedGoalPurchaseDelete } from "@/lib/transaction-delete";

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
  /**
   * The ledger's cash cap changes, each shown as a row on its day; changes in
   * a month with no transaction between show as one (`withCashCapChanges`).
   */
  cashCapChanges?: CashCapChange[];
  /**
   * The cap the history opens with (`cashCapHistory`, #1161): shown on the
   * starting balance of its day, else as the history's first row.
   */
  openingCashCap?: OpeningCashCap;
  ledgerName: string;
  /**
   * The last day whose transactions have posted, the browser's today
   * (`usePostedThroughDay`): a transaction dated after it is marked Scheduled
   * (#1157).
   */
  postedThrough: CalendarDay;
  transactions: BudgetLedgerTransaction[];
  isLoading: boolean;
  onAddExpense: () => void;
  onAddDeposit?: () => void;
  onDeleteTransaction: (
    id: string,
    closedGoal?: ClosedGoalPurchaseDelete,
  ) => void;
  onEditTransaction?: (transaction: BudgetLedgerTransaction) => void;
  /**
   * How far below zero deleting a transaction takes the Ledger's cash
   * (#1264), for its delete confirmation to warn of; zero when it doesn't.
   */
  deleteBelowZero?: (id: string) => number;
}

/** Direction, date, type, description, amount, balance and actions. */
const COLUMN_COUNT = 7;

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
  postedThrough,
  transactions,
  isLoading,
  onAddExpense,
  onAddDeposit,
  onDeleteTransaction,
  onEditTransaction,
  deleteBelowZero,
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
  // Worked out on opening, so it holds once the delete removes the row.
  const [deleteBelowZeroAmount, setDeleteBelowZeroAmount] = useState(0);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  // One transaction swiped open at a time, across every month.
  const swipeRow = useSwipeOpenRow();

  function handleDeleteClick(row: LedgerTransactionRowData) {
    setDeleteTarget(row);
    setDeleteBelowZeroAmount(deleteBelowZero?.(row.id) ?? 0);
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
        // On a phone the rows stack (#1207): the date and type go under the
        // description and the balance under the amount, so nothing needs
        // scrolling sideways. The card is a size container, so the layout
        // follows the card's width, not the viewport's.
        <Card className="@container overflow-hidden">
          {/* relative keeps the sr-only header, which is absolutely positioned,
              inside the scroll area; otherwise it widens the page. */}
          <div className="relative overflow-x-auto">
            <table className="w-full">
              <LedgerTransactionTableHead />
              {/* Newest first, each month its own row group (#870). */}
              {months.slice(0, monthsShown).map((history) => (
                <LedgerHistoryMonthRows
                  key={history.month}
                  history={history}
                  columnCount={COLUMN_COUNT}
                  startId={startId}
                  openingCashCap={openingCashCap?.cashCap}
                  postedThrough={postedThrough}
                  onDelete={handleDeleteClick}
                  onEdit={onEditTransaction}
                  swipeRow={swipeRow}
                />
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
        belowZero={deleteBelowZeroAmount}
        open={isDeleteOpen}
        onConfirm={handleDeleteConfirm}
        onOpenChange={setIsDeleteOpen}
      />
    </div>
  );
}

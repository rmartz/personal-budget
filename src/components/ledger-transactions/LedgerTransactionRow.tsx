"use client";

import { Flag, Pencil, Trash2 } from "lucide-react";

import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import {
  type LedgerTransactionGoalLink,
  LedgerTransactionGoalNote,
} from "@/components/ledger-transactions/LedgerTransactionGoalNote";
import { PINNED_ACTIONS_CELL } from "@/components/ledger-transactions/pinned-actions";
import type { TransactionWithBalance } from "@/components/ledger-transactions/running-balances";
import {
  HOVER_ROW_ACTIONS_CELL,
  HOVER_ROW_ACTIONS_PANEL,
} from "@/components/row-actions/hover-row-actions";
import { Button } from "@/components/ui/button";
import { formatCalendarDay } from "@/lib/dates";
import {
  BudgetLedgerTransactionType,
  investedChangeOf,
  isInvestmentMove,
  isOneOffDeposit,
  startingInvestedOf,
} from "@/lib/firebase/schema/budget-ledger-transactions";
import { formatCurrency } from "@/lib/formatters";
import { cn } from "@/lib/utils";

/** A transaction as the history lists it. */
export interface LedgerTransactionRowData extends TransactionWithBalance {
  /** Half of a moved goal's funding transfer: read-only. */
  isGoalTransfer: boolean;
  goalLink?: LedgerTransactionGoalLink | undefined;
}

export interface LedgerTransactionRowProps {
  transaction: LedgerTransactionRowData;
  /** Dated after today: it counts only from its date (#1157). */
  isScheduled?: boolean;
  /** On a starting balance: the cash cap the ledger starts with (#1161). */
  openingCashCap?: number | undefined;
  onDelete: (transaction: LedgerTransactionRowData) => void;
  onEdit?: ((transaction: LedgerTransactionRowData) => void) | undefined;
}

/**
 * One transaction in a ledger's history. A starting balance (#849) is marked
 * as where the history begins: a muted band with a top border, like the
 * month markers, labelled "Start of history" with a flag, with its cash and
 * invested parts and the cash cap it starts with (#1161). It is always
 * read-only: it changes only through Edit ledger, so it has no edit or
 * delete actions.
 *
 * An investment move (#1137) shows which way it went and how much moved, in
 * muted text: it changes the split, not the running balance. Its Edit opens
 * the Move money dialog (#1154).
 *
 * A scheduled transaction (#1157) is marked "Scheduled" beside its date.
 */
export function LedgerTransactionRow({
  transaction: tx,
  isScheduled = false,
  openingCashCap,
  onDelete,
  onEdit,
}: LedgerTransactionRowProps) {
  const isStart = tx.kind === "startingBalance";
  const isMove = isInvestmentMove(tx);
  const moved = investedChangeOf(tx);
  const invested = startingInvestedOf(tx);
  return (
    <tr
      className={cn(
        "group border-b last:border-b-0",
        isStart ? "border-t bg-muted/40" : "hover:bg-muted/30",
      )}
      data-starting-balance={isStart || undefined}
    >
      <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground">
        {formatCalendarDay(tx.date)}
        {isScheduled && (
          <span
            className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium"
            data-testid="scheduled-badge"
          >
            {LEDGER_TRANSACTION_LIST_COPY.scheduledBadge}
          </span>
        )}
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-4 py-3 text-sm",
          isStart && "font-semibold",
        )}
      >
        {isStart ? (
          <span className="flex items-center gap-1">
            <Flag aria-hidden="true" className="size-3.5 shrink-0" />
            {LEDGER_TRANSACTION_LIST_COPY.typeStartingBalance}
          </span>
        ) : isMove ? (
          moved < 0 ? (
            LEDGER_TRANSACTION_LIST_COPY.typeMoveToCash
          ) : (
            LEDGER_TRANSACTION_LIST_COPY.typeMoveToInvestments
          )
        ) : tx.type === BudgetLedgerTransactionType.Deposit ? (
          LEDGER_TRANSACTION_LIST_COPY.typeDeposit
        ) : (
          LEDGER_TRANSACTION_LIST_COPY.typeExpense
        )}
      </td>
      <td className="w-full px-4 py-3 text-sm wrap-anywhere">
        {tx.description}
        {isStart && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {LEDGER_TRANSACTION_LIST_COPY.startingBalanceParts(
              formatCurrency(tx.amount - invested),
              formatCurrency(invested),
            )}
          </p>
        )}
        {isStart && openingCashCap !== undefined && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {LEDGER_TRANSACTION_LIST_COPY.startingBalanceCashCap({
              cashCap: formatCurrency(openingCashCap),
            })}
          </p>
        )}
        {isMove && (
          <p className="mt-0.5 text-xs text-muted-foreground">
            {LEDGER_TRANSACTION_LIST_COPY.moveHint}
          </p>
        )}
        {tx.notes !== undefined && (
          <p className="mt-0.5 whitespace-pre-line text-xs text-muted-foreground">
            {tx.notes}
          </p>
        )}
        <LedgerTransactionGoalNote
          isGoalTransfer={tx.isGoalTransfer}
          isOneOff={isOneOffDeposit(tx)}
          goalLink={tx.goalLink}
        />
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-4 py-3 text-right font-mono text-sm",
          isMove && "text-muted-foreground",
        )}
      >
        {formatCurrency(
          isMove
            ? Math.abs(moved)
            : tx.type === BudgetLedgerTransactionType.Expense
              ? -tx.amount
              : tx.amount,
        )}
      </td>
      <td
        className={cn(
          "whitespace-nowrap px-4 py-3 text-right font-mono text-sm",
          tx.runningBalance < 0 && "text-destructive",
        )}
      >
        {formatCurrency(tx.runningBalance)}
      </td>
      {/* With a pointer that can hover, the actions float over the row's end
          only while it is hovered or holds keyboard focus, as in the goals
          table. Touch screens keep the pinned column (#850). */}
      <td
        className={cn(
          PINNED_ACTIONS_CELL,
          "bg-card text-right",
          HOVER_ROW_ACTIONS_CELL,
        )}
      >
        {!tx.isGoalTransfer && !isStart && (
          <div
            className={cn(
              "flex items-center justify-end gap-1",
              HOVER_ROW_ACTIONS_PANEL,
            )}
            data-transaction-actions
          >
            {onEdit !== undefined && (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={LEDGER_TRANSACTION_LIST_COPY.editAriaLabel({
                  description: tx.description,
                })}
                onClick={() => {
                  onEdit(tx);
                }}
              >
                <Pencil aria-hidden="true" className="size-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={LEDGER_TRANSACTION_LIST_COPY.deleteAriaLabel({
                description: tx.description,
              })}
              onClick={() => {
                onDelete(tx);
              }}
            >
              <Trash2 aria-hidden="true" className="size-4 text-destructive" />
            </Button>
          </div>
        )}
      </td>
    </tr>
  );
}

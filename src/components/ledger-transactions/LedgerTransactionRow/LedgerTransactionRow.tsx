"use client";

import { billPaymentToSkip } from "@/components/ledger-transactions/bill-payment";
import { LEDGER_TRANSACTION_LIST_COPY } from "@/components/ledger-transactions/copy";
import {
  type LedgerTransactionGoalLink,
  LedgerTransactionGoalNote,
} from "@/components/ledger-transactions/LedgerTransactionGoalNote";
import { LedgerTransactionActionsCell } from "@/components/ledger-transactions/LedgerTransactionRow/LedgerTransactionActionsCell";
import { TransactionDirectionCell } from "@/components/ledger-transactions/LedgerTransactionRow/TransactionDirectionCell";
import { TransactionTypeLabel } from "@/components/ledger-transactions/LedgerTransactionRow/TransactionTypeLabel";
import {
  NARROW_ONLY,
  TRANSACTION_AMOUNT_CELL,
  TRANSACTION_DESCRIPTION_CELL,
  WIDE_ONLY_CELL,
} from "@/components/ledger-transactions/narrow-table";
import type { TransactionWithBalance } from "@/components/ledger-transactions/running-balances";
import {
  MONEY_TONE_ROW,
  moneyToneOf,
} from "@/components/money-tone/money-tone";
import {
  editDeleteActions,
  type SwipeOpenRowProps,
} from "@/components/swipe-reveal/SwipeReveal";
import { SwipeRevealRow } from "@/components/swipe-reveal/SwipeRevealRow";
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
  /** Whether a swipe has revealed its actions, kept by its list. */
  swipe: SwipeOpenRowProps;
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
 * An icon down its left edge shows whether it is money in or out (#1427). A
 * deposit's row is tinted blue and an expense's yellow (#1456), so what sits on
 * it darkens the tint (`bg-foreground/8`) rather than covering it with grey.
 *
 * A scheduled transaction (#1157) is marked "Scheduled" beside its date.
 *
 * In a narrow card (a phone) the row stacks (#1207): the date and type go
 * under the description and the balance under the amount, so the
 * description and amount show without scrolling sideways.
 *
 * On a touch screen a left swipe reveals its Edit and Delete, and its own
 * buttons are hidden there.
 */
export function LedgerTransactionRow({
  transaction: tx,
  isScheduled = false,
  openingCashCap,
  onDelete,
  onEdit,
  swipe,
}: LedgerTransactionRowProps) {
  const isStart = tx.kind === "startingBalance";
  const hasActions = !tx.isGoalTransfer && !isStart;
  const isMove = isInvestmentMove(tx);
  const moved = investedChangeOf(tx);
  const invested = startingInvestedOf(tx);
  const date = formatCalendarDay(tx.date);
  const scheduledBadge = (testId: string) =>
    isScheduled && (
      <span
        className="ml-2 rounded-md bg-foreground/8 px-1.5 py-0.5 text-xs font-medium"
        data-testid={testId}
      >
        {LEDGER_TRANSACTION_LIST_COPY.scheduledBadge}
      </span>
    );
  const balanceClassName = cn(tx.runningBalance < 0 && "text-destructive");
  const swipeActions = hasActions
    ? editDeleteActions({
        onEdit:
          onEdit === undefined
            ? undefined
            : () => {
                onEdit(tx);
              },
        onDelete: () => {
          onDelete(tx);
        },
        deleteLabel:
          billPaymentToSkip(tx) === undefined
            ? undefined
            : LEDGER_TRANSACTION_LIST_COPY.skipBillPaymentButton,
      })
    : [];
  return (
    <SwipeRevealRow
      actions={swipeActions}
      open={swipe.open}
      onOpenChange={swipe.onOpenChange}
      className={cn(
        "group border-b last:border-b-0",
        isStart ? "border-t bg-muted/40" : "alternating-row hoverable-row",
        MONEY_TONE_ROW[moneyToneOf(tx)],
      )}
      data-starting-balance={isStart || undefined}
    >
      <TransactionDirectionCell transaction={tx} />
      <td
        className={cn(
          WIDE_ONLY_CELL,
          "whitespace-nowrap text-sm text-muted-foreground",
        )}
      >
        {date}
        {scheduledBadge("scheduled-badge")}
      </td>
      <td
        className={cn(
          WIDE_ONLY_CELL,
          "whitespace-nowrap text-sm",
          isStart && "font-semibold",
        )}
      >
        <TransactionTypeLabel transaction={tx} />
      </td>
      <td
        className={cn(
          TRANSACTION_DESCRIPTION_CELL,
          "w-full text-sm wrap-anywhere",
        )}
      >
        <span
          className={cn(isStart && "font-semibold @2xl:font-normal")}
          data-transaction-description
        >
          {tx.description}
        </span>
        <p
          className={cn(NARROW_ONLY, "mt-0.5 text-xs text-muted-foreground")}
          data-narrow-meta
        >
          <span className="whitespace-nowrap">{date}</span>{" "}
          <span aria-hidden="true">
            {LEDGER_TRANSACTION_LIST_COPY.narrowDetailSeparator}
          </span>{" "}
          <TransactionTypeLabel transaction={tx} />
          {scheduledBadge("scheduled-badge-narrow")}
        </p>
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
          isBillPayment={tx.billDueOn !== undefined}
          isGoalTransfer={tx.isGoalTransfer}
          isOneOff={isOneOffDeposit(tx)}
          goalLink={tx.goalLink}
        />
      </td>
      <td
        className={cn(
          TRANSACTION_AMOUNT_CELL,
          "whitespace-nowrap text-right align-top text-sm @2xl:align-middle",
        )}
      >
        <span className={cn(isMove && "text-muted-foreground")}>
          {formatCurrency(
            isMove
              ? Math.abs(moved)
              : tx.type === BudgetLedgerTransactionType.Expense
                ? -tx.amount
                : tx.amount,
          )}
        </span>{" "}
        <span
          className={cn(
            NARROW_ONLY,
            "mt-0.5 text-xs text-muted-foreground",
            balanceClassName,
          )}
          data-narrow-balance
        >
          {formatCurrency(tx.runningBalance)}
        </span>
      </td>
      <td
        className={cn(
          WIDE_ONLY_CELL,
          "whitespace-nowrap text-right text-sm",
          balanceClassName,
        )}
      >
        {formatCurrency(tx.runningBalance)}
      </td>
      <LedgerTransactionActionsCell
        transaction={tx}
        hasActions={hasActions}
        isStartingBalance={isStart}
        onDelete={onDelete}
        onEdit={onEdit}
      />
    </SwipeRevealRow>
  );
}

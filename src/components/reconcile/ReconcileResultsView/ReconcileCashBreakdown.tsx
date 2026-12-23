"use client";

import type { ReactNode } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { currencyFormatter, formatCurrency } from "@/lib/formatters";
import type { CashBreakdown } from "@/lib/reconciliation/cash-breakdown";
import { cn } from "@/lib/utils";

export interface ReconcileCashBreakdownProps {
  breakdown: CashBreakdown;
}

interface CashRow {
  className?: string;
  key: string;
  label: ReactNode;
  /** Taken away from the rows above: a "−" before the label, not the amount. */
  subtracted?: boolean;
  value: string;
  valueClassName?: string;
}

// A total: a heavier rule above it and a label in full colour, so it reads as
// what the rows above add up to.
export const TOTAL_ROW = "border-t-2 font-semibold [&>dt]:text-foreground";

// The warning colour other amber warnings use, for a gap's amount only.
export const GAP_AMOUNT = "text-amber-700 dark:text-amber-400";

const minus = (amount: number) =>
  COPY.minusAmount({ amount: currencyFormatter.format(amount) });

/**
 * The cash in the accounts, less the trade, the expenses and the reserves (one
 * combined row for a month closed before accounts had targets), down to the
 * free cash, which is then compared with the ledger cash: what is left is the
 * unallocated cash, or the cash gap when the ledgers hold more. A gap's amount
 * is negative and amber, a warning; its label keeps the normal colour, with an
 * info tooltip saying what it is. Red stays for the "bad" state, a negative
 * ledger balance.
 *
 * Expenses and reserves show their own sign: positive in the normal case, so
 * a "−" before the label says they are taken away. A negative amount is the
 * unusual case, such as a card refund that leaves a credit balance.
 */
export function ReconcileCashBreakdown({
  breakdown,
}: ReconcileCashBreakdownProps) {
  const { expensesSplit, remainder, trade } = breakdown;
  const rows: CashRow[] = [
    {
      key: "accounts",
      label: (
        <InfoTooltip label={COPY.cashInAccountsHint}>
          {COPY.cashInAccounts}
        </InfoTooltip>
      ),
      value: currencyFormatter.format(breakdown.accountCash),
    },
    ...(trade === undefined
      ? []
      : [
          trade.kind === "buy"
            ? {
                key: "trade",
                label: (
                  <InfoTooltip label={COPY.toInvestmentsHint}>
                    {COPY.toInvestments}
                  </InfoTooltip>
                ),
                value: minus(trade.amount),
              }
            : {
                key: "trade",
                label: (
                  <InfoTooltip label={COPY.fromInvestmentsHint}>
                    {COPY.fromInvestments}
                  </InfoTooltip>
                ),
                value: COPY.plusAmount({
                  amount: currencyFormatter.format(trade.amount),
                }),
              },
        ]),
    // A month closed before accounts had targets has only the combined figure.
    ...(expensesSplit === undefined
      ? [
          {
            key: "expenses-and-reserves",
            label: (
              <InfoTooltip label={COPY.expensesAndReservesHint}>
                {COPY.expensesAndReserves}
              </InfoTooltip>
            ),
            subtracted: true,
            value: formatCurrency(breakdown.expensesAndReserves),
          },
        ]
      : [
          {
            key: "expenses",
            label: (
              <InfoTooltip label={COPY.expensesHint}>
                {COPY.expenses}
              </InfoTooltip>
            ),
            subtracted: true,
            value: formatCurrency(expensesSplit.expenses),
          },
          {
            key: "reserves",
            label: (
              <InfoTooltip label={COPY.reservesHint}>
                {COPY.reserves}
              </InfoTooltip>
            ),
            subtracted: true,
            value: formatCurrency(expensesSplit.reserves),
          },
        ]),
    {
      className: TOTAL_ROW,
      key: "free",
      label: (
        <InfoTooltip label={COPY.freeCashHint}>{COPY.freeCash}</InfoTooltip>
      ),
      // Below zero in a gap month, with a true minus sign.
      value: formatCurrency(breakdown.freeCash),
    },
    // Positive: it is the figure the free cash is compared with, not a debt.
    {
      key: "ledgers",
      label: (
        <InfoTooltip label={COPY.ledgerCashHint}>{COPY.ledgerCash}</InfoTooltip>
      ),
      value: currencyFormatter.format(breakdown.ledgerCash),
    },
    {
      className: TOTAL_ROW,
      key: "remainder",
      label:
        remainder.kind === "gap" ? (
          <InfoTooltip
            label={COPY.cashGapHint({
              amount: currencyFormatter.format(remainder.amount),
            })}
          >
            {COPY.cashGap}
          </InfoTooltip>
        ) : (
          <InfoTooltip label={COPY.unallocatedCashHint}>
            {COPY.unallocatedCash}
          </InfoTooltip>
        ),
      // A gap is negative, since it is cash the accounts are short, and
      // amber: a warning, not the red of a negative balance.
      value:
        remainder.kind === "gap"
          ? formatCurrency(-remainder.amount)
          : currencyFormatter.format(remainder.amount),
      valueClassName: remainder.kind === "gap" ? GAP_AMOUNT : undefined,
    },
  ];

  return (
    <div role="group" aria-label={COPY.cashBreakdown}>
      <dl className="divide-y">
        {rows.map((row) => (
          <div
            key={row.key}
            className={cn("flex justify-between px-4 py-2", row.className)}
          >
            <dt className="text-muted-foreground">
              {row.subtracted && (
                <>
                  <span data-operator aria-hidden="true" className="mr-1.5">
                    −
                  </span>
                  <span data-operator className="sr-only">
                    {COPY.subtractedRow}
                  </span>
                </>
              )}
              {row.label}
            </dt>
            <dd
              className={cn(
                "font-medium whitespace-nowrap tabular-nums",
                row.valueClassName,
              )}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

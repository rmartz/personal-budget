"use client";

import type { ReactNode } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { remainderTerm } from "@/components/reconcile/ReconcileResultsView/remainder-term";
import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow";
import { formatCurrency } from "@/lib/formatters";
import type { CashBreakdown } from "@/lib/reconciliation/cash-breakdown";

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

/**
 * The cash in the accounts, less the trade, the Bills, the credit cards and the
 * reserves, down to the free cash, which is then compared with the ledger cash:
 * what is left is the unallocated cash, or the cash gap when the ledgers hold more. With deposits
 * scheduled (#1359) or Ledger money not invested (#1368) it is the cash left
 * before them, which the card above takes them off. A gap's amount is negative
 * and amber, a warning; its label keeps the normal colour, with an info
 * tooltip saying what it is. Red stays for
 * the "bad" state, a negative ledger balance.
 *
 * Credit cards have no row when nothing is held for them. Bills and cards share
 * one in a closed month that can't tell them apart (`closedHeldForCards`), and
 * with the reserves too in one closed before accounts had targets.
 *
 * A buy, the Bills, the cards and the reserves show their own sign: positive in
 * the normal case, with a "−" before the label saying they are taken away. A
 * negative amount is the unusual case. Cards never reach it: one in credit
 * after a refund counts as 0 (`splitCardBalances`).
 */
export function ReconcileCashBreakdown({
  breakdown,
}: ReconcileCashBreakdownProps) {
  const { expensesSplit, remainder, trade } = breakdown;
  const byKind = expensesSplit?.byKind;
  const left = remainderTerm(breakdown);
  const rows: CashRow[] = [
    {
      key: "accounts",
      label: (
        <InfoTooltip label={COPY.cashInAccountsHint}>
          {COPY.cashInAccounts}
        </InfoTooltip>
      ),
      value: formatCurrency(breakdown.accountCash),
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
                subtracted: true,
                value: formatCurrency(trade.amount),
              }
            : {
                key: "trade",
                label: (
                  <InfoTooltip label={COPY.fromInvestmentsHint}>
                    {COPY.fromInvestments}
                  </InfoTooltip>
                ),
                value: COPY.plusAmount({
                  amount: formatCurrency(trade.amount),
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
          ...(byKind === undefined
            ? [
                {
                  key: "bills-and-cards",
                  label: (
                    <InfoTooltip label={COPY.billsAndCardsHint}>
                      {COPY.billsAndCards}
                    </InfoTooltip>
                  ),
                  subtracted: true,
                  value: formatCurrency(expensesSplit.expenses),
                },
              ]
            : [
                {
                  key: "bills",
                  label: (
                    <InfoTooltip label={COPY.billsHint}>
                      {COPY.bills}
                    </InfoTooltip>
                  ),
                  subtracted: true,
                  value: formatCurrency(byKind.bills),
                },
                ...(byKind.cards === 0
                  ? []
                  : [
                      {
                        key: "cards",
                        label: (
                          <InfoTooltip label={COPY.creditCardsHint}>
                            {COPY.creditCards}
                          </InfoTooltip>
                        ),
                        subtracted: true,
                        value: formatCurrency(byKind.cards),
                      },
                    ]),
              ]),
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
      value: formatCurrency(breakdown.ledgerCash),
    },
    {
      className: TOTAL_ROW,
      key: "remainder",
      label:
        remainder.kind === "gap" ? (
          <InfoTooltip
            label={COPY.cashGapHint({
              amount: formatCurrency(remainder.amount),
            })}
          >
            {COPY.cashGap}
          </InfoTooltip>
        ) : (
          <InfoTooltip label={left.hint}>{left.label}</InfoTooltip>
        ),
      // A gap is negative, since it is cash the accounts are short, and
      // amber: a warning, not the red of a negative balance.
      value:
        remainder.kind === "gap"
          ? formatCurrency(-remainder.amount)
          : formatCurrency(remainder.amount),
      valueClassName: remainder.kind === "gap" ? GAP_AMOUNT : undefined,
    },
  ];

  return (
    <div role="group" aria-label={COPY.cashBreakdown}>
      <dl className="divide-y">
        {rows.map(({ key, ...row }) => (
          <WorkedFigureRow key={key} {...row} />
        ))}
      </dl>
    </div>
  );
}

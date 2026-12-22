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
  value: string;
}

// A total: a heavier rule above it and a label in full colour, so it reads as
// what the rows above add up to.
const TOTAL_ROW = "border-t-2 font-semibold [&>dt]:text-foreground";

// The warning colour other amber warnings use, for the label and the amount.
const GAP_ROW =
  "text-amber-700 dark:text-amber-400 [&>dt]:text-amber-700 dark:[&>dt]:text-amber-400";

const minus = (amount: number) =>
  COPY.minusAmount({ amount: currencyFormatter.format(amount) });

/**
 * The cash in the accounts, less the trade, bills and reserves, down to the
 * free cash, which is then compared with the ledger cash: what is left is the
 * unallocated cash, or the cash gap when the ledgers hold more. A gap is shown
 * as a positive amount in amber, a warning, with a tooltip saying what it is.
 * Red stays for the "bad" state, a negative ledger balance.
 */
export function ReconcileCashBreakdown({
  breakdown,
}: ReconcileCashBreakdownProps) {
  const { remainder, trade } = breakdown;
  const rows: CashRow[] = [
    {
      key: "accounts",
      label: COPY.cashInAccounts,
      value: currencyFormatter.format(breakdown.accountCash),
    },
    ...(trade === undefined
      ? []
      : [
          trade.kind === "buy"
            ? { key: "trade", label: COPY.toInvest, value: minus(trade.amount) }
            : {
                key: "trade",
                label: COPY.toSell,
                value: COPY.plusAmount({
                  amount: currencyFormatter.format(trade.amount),
                }),
              },
        ]),
    {
      key: "bills",
      label: (
        <InfoTooltip label={COPY.billsAndReservesHint}>
          {COPY.billsAndReserves}
        </InfoTooltip>
      ),
      value: minus(breakdown.billsAndReserves),
    },
    {
      className: TOTAL_ROW,
      key: "free",
      label: COPY.freeCash,
      // Below zero in a gap month, with a true minus sign.
      value: formatCurrency(breakdown.freeCash),
    },
    // Positive: it is the figure the free cash is compared with, not a debt.
    {
      key: "ledgers",
      label: COPY.ledgerCash,
      value: currencyFormatter.format(breakdown.ledgerCash),
    },
    {
      // A gap is a warning, in amber, not the red of a negative balance:
      // the ledgers hold cash the accounts don't have free.
      className: cn(TOTAL_ROW, remainder.kind === "gap" && GAP_ROW),
      key: "remainder",
      label:
        remainder.kind === "gap" ? (
          <InfoTooltip
            label={COPY.cashGapHint({
              amount: currencyFormatter.format(remainder.amount),
            })}
            variant="warning"
          >
            {COPY.cashGap}
          </InfoTooltip>
        ) : (
          COPY.unallocatedCash
        ),
      value: currencyFormatter.format(remainder.amount),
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
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="font-medium tabular-nums">{row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

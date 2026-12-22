"use client";

import { useId } from "react";

import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { formatSignedCurrency } from "@/lib/formatters";
import type { TradeSteps } from "@/lib/reconciliation/trade-steps";
import { cn } from "@/lib/utils";

export interface ReconcileTradeBreakdownProps {
  steps: TradeSteps;
}

// A total: a heavier rule above it and a label in full colour, as in the cash
// rows.
const TOTAL_ROW = "border-t-2 font-semibold [&>dt]:text-foreground";

/**
 * The steps `recommendTrade` took to the month's trade, signed so a buy is
 * positive and a sale negative: the ledgers' trades, then what was already
 * invested, the posture, any cash shortfall and any cap at the holdings'
 * worth, each only when it changed something, adding up to the trade.
 */
export function ReconcileTradeBreakdown({
  steps,
}: ReconcileTradeBreakdownProps) {
  const hintId = useId();
  const rows = [
    { key: "ledgers", label: COPY.ledgerTradesStep, value: steps.ledgers },
    {
      key: "invested",
      label: COPY.alreadyInvestedStep,
      value: steps.alreadyInvested,
    },
    {
      key: "posture",
      // The posture the stored trade was worked out under, which the live
      // posture may since have left.
      label: COPY.postureStep({
        posture: COPY.postureLabels[steps.postureUsed],
      }),
      value: steps.posture,
    },
    { key: "cash", label: COPY.cashShortfallStep, value: steps.cash },
    { key: "holdings", label: COPY.holdingsLimitStep, value: steps.holdings },
  ].filter((row) => row.key === "ledgers" || row.value !== 0);
  const total =
    steps.amount > 0
      ? COPY.toInvest
      : steps.amount < 0
        ? COPY.toSell
        : COPY.noTrade;

  return (
    <div
      role="group"
      aria-label={COPY.tradeBreakdown}
      aria-describedby={hintId}
    >
      <p id={hintId} className="px-4 pt-2 text-xs text-muted-foreground">
        {COPY.tradeStepsHint}
      </p>
      <dl className="divide-y">
        {[...rows, { key: "total", label: total, value: steps.amount }].map(
          (row) => (
            <div
              key={row.key}
              className={cn(
                "flex justify-between px-4 py-2",
                row.key === "total" && TOTAL_ROW,
              )}
            >
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="font-medium whitespace-nowrap tabular-nums">
                {formatSignedCurrency(row.value)}
              </dd>
            </div>
          ),
        )}
      </dl>
    </div>
  );
}

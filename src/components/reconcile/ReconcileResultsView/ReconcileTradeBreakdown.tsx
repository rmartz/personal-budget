"use client";

import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import type { Posture } from "@/lib/firebase/schema/investments";
import { formatSignedCurrency } from "@/lib/formatters";
import type { TradeSteps } from "@/lib/reconciliation/trade-steps";
import { cn } from "@/lib/utils";

export interface ReconcileTradeBreakdownProps {
  posture: Posture;
  steps: TradeSteps;
}

// A total: a heavier rule above it and a label in full colour, as in the cash
// rows.
const TOTAL_ROW = "border-t-2 font-semibold [&>dt]:text-foreground";

const HINT_ID = "reconcile-trade-steps-hint";

/**
 * The steps `recommendTrade` took to the month's trade, signed so a buy is
 * positive and a sale negative: the ledgers' trades, then what was already
 * invested, the posture and any cash shortfall, each only when it changed
 * something, adding up to the trade.
 */
export function ReconcileTradeBreakdown({
  posture,
  steps,
}: ReconcileTradeBreakdownProps) {
  const rows = [
    { key: "ledgers", label: COPY.ledgerTradesStep, value: steps.ledgers },
    {
      key: "invested",
      label: COPY.alreadyInvestedStep,
      value: steps.alreadyInvested,
    },
    {
      key: "posture",
      label: COPY.postureStep({ posture: COPY.postureLabels[posture] }),
      value: steps.posture,
    },
    { key: "cash", label: COPY.cashShortfallStep, value: steps.cash },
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
      aria-describedby={HINT_ID}
    >
      <p id={HINT_ID} className="px-4 pt-2 text-xs text-muted-foreground">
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
              <dd className="font-medium tabular-nums">
                {formatSignedCurrency(row.value)}
              </dd>
            </div>
          ),
        )}
      </dl>
    </div>
  );
}

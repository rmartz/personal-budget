"use client";

import type { ReactNode } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { TOTAL_ROW } from "@/components/reconcile/ReconcileResultsView/ReconcileCashBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import type { Posture } from "@/lib/firebase/schema/investments";
import { formatSignedCurrency } from "@/lib/formatters";
import { toCents } from "@/lib/reconciliation/to-cents";
import type { TradeSteps } from "@/lib/reconciliation/trade-steps";
import { cn } from "@/lib/utils";

export interface ReconcileTradeBreakdownProps {
  /** The ledgers' trades, for a month with no steps to show. */
  ledgerTrades: number;
  /** The posture, for a month with no steps to show. */
  posture: Posture;
  steps: TradeSteps | undefined;
}

interface TradeRow {
  className?: string;
  key: string;
  label: ReactNode;
  value: string;
}

/**
 * The steps `recommendTrade` took to the month's trade, signed so a buy is
 * positive and a sale negative: the ledgers' trades, then what was already
 * invested, the posture, any cash shortfall and any cap at the holdings'
 * worth, each only when it changed something. Below a rule, the posture the
 * trade was worked out under and the trade they add up to. A month closed
 * before the steps were stored shows the ledgers' trades and the posture.
 */
export function ReconcileTradeBreakdown({
  ledgerTrades,
  posture,
  steps,
}: ReconcileTradeBreakdownProps) {
  const ledgersLabel = (
    <InfoTooltip label={COPY.ledgerTradesHint}>
      {COPY.ledgerTradesStep}
    </InfoTooltip>
  );
  const stepRows: TradeRow[] =
    steps === undefined
      ? [
          {
            key: "ledgers",
            label: ledgersLabel,
            value: formatSignedCurrency(toCents(ledgerTrades)),
          },
        ]
      : [
          { key: "ledgers", label: ledgersLabel, value: steps.ledgers },
          {
            key: "invested",
            label: COPY.alreadyInvestedStep,
            value: steps.alreadyInvested,
          },
          {
            key: "posture",
            // The posture the stored trade was worked out under, which the
            // live posture may since have left.
            label: COPY.postureStep({
              posture: COPY.postureLabels[steps.postureUsed],
            }),
            value: steps.posture,
          },
          { key: "cash", label: COPY.cashShortfallStep, value: steps.cash },
          {
            key: "holdings",
            label: COPY.holdingsLimitStep,
            value: steps.holdings,
          },
        ]
          .filter((row) => row.key === "ledgers" || row.value !== 0)
          .map((row) => ({ ...row, value: formatSignedCurrency(row.value) }));
  const outcome =
    steps === undefined
      ? []
      : [
          {
            className: "font-semibold [&>dt]:text-foreground",
            key: "total",
            label:
              steps.amount > 0
                ? COPY.toInvest
                : steps.amount < 0
                  ? COPY.toSell
                  : COPY.noTrade,
            value: formatSignedCurrency(steps.amount),
          },
        ];
  const rows: TradeRow[] = [
    ...stepRows,
    {
      className: TOTAL_ROW,
      key: "posture-used",
      label: COPY.posture,
      value: COPY.postureLabels[steps?.postureUsed ?? posture],
    },
    ...outcome,
  ];

  return (
    <div role="group" aria-label={COPY.tradeBreakdown}>
      <dl className="divide-y">
        {rows.map((row) => (
          <div
            key={row.key}
            className={cn("flex justify-between px-4 py-2", row.className)}
          >
            <dt className="text-muted-foreground">{row.label}</dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

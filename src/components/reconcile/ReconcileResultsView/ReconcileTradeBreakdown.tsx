"use client";

import type { ReactNode } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import type { Posture } from "@/lib/firebase/schema/investments";
import { currencyFormatter, formatSignedCurrency } from "@/lib/formatters";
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
 * invested and the posture, each only when it changed something. When a limit
 * held the trade back (the cash, or the holdings' worth), they add up to a
 * planned trade instead, and the outcome's tooltip names the limit. Below a
 * rule, the posture the trade was worked out under and the trade. A month closed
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
        ]
          .filter((row) => row.key === "ledgers" || row.value !== 0)
          .map((row) => ({ ...row, value: formatSignedCurrency(row.value) }));
  const limit = steps?.limit;
  // What held the trade back, measured before any trade, so the outcome
  // explains itself without a row that depends on it.
  const limitHint =
    limit === undefined
      ? undefined
      : {
          cashShortfall: COPY.limitedByCashShortfall,
          freeCash: COPY.limitedByFreeCash,
          holdings: COPY.limitedByHoldings,
        }[limit.by]({ amount: currencyFormatter.format(limit.amount) });
  const outcomeLabel =
    steps === undefined
      ? undefined
      : steps.amount > 0
        ? COPY.toInvest
        : steps.amount < 0
          ? COPY.toSell
          : COPY.noTrade;
  const rows: TradeRow[] = [
    ...stepRows,
    ...(steps && limit
      ? [
          {
            className: "border-t-2",
            key: "planned",
            label: COPY.plannedTrade,
            value: formatSignedCurrency(steps.planned),
          },
        ]
      : []),
    {
      // The rule between the raw figures and the decision; not a total.
      className: "border-t-2",
      key: "posture-used",
      label: COPY.posture,
      value: COPY.postureLabels[steps?.postureUsed ?? posture],
    },
    ...(steps && outcomeLabel
      ? [
          {
            className: "font-semibold [&>dt]:text-foreground",
            key: "total",
            label:
              limitHint === undefined ? (
                outcomeLabel
              ) : (
                <InfoTooltip label={limitHint}>{outcomeLabel}</InfoTooltip>
              ),
            value: formatSignedCurrency(steps.amount),
          },
        ]
      : []),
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

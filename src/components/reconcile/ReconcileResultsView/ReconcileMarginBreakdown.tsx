"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { TOTAL_ROW } from "@/components/reconcile/ReconcileResultsView/ReconcileCashBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow";
import {
  currencyFormatter,
  formatCurrency,
  formatSignedCurrency,
} from "@/lib/formatters";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface ReconcileMarginBreakdownProps {
  result: Pick<
    ReconciliationResult,
    "holdingsTotal" | "investmentMargin" | "ledgerInvestedTotal" | "trade"
  >;
}

/**
 * How the investment margin adds up: what the holdings are worth, less the
 * ledgers' invested balances at the month's start and what was invested this
 * month (#1180). Months closed before the totals were stored show the margin
 * alone. The margin is neutral either way: no colour marks it as good or bad.
 * The two subtracted rows keep their own sign, marked by a "−" before the
 * label: positive normally, negative after a sale earlier in the month.
 */
export function ReconcileMarginBreakdown({
  result,
}: ReconcileMarginBreakdownProps) {
  const invested = toCents(result.trade?.alreadyInvestedThisMonth ?? 0);
  const holdingsTotal =
    result.holdingsTotal === undefined
      ? undefined
      : toCents(result.holdingsTotal);
  const ledgerInvestedTotal =
    result.ledgerInvestedTotal === undefined
      ? undefined
      : toCents(result.ledgerInvestedTotal);
  const hasParts =
    holdingsTotal !== undefined && ledgerInvestedTotal !== undefined;
  // With its parts shown, the margin is their sum in whole cents, so the rows
  // always add up even when a stored figure carries a fraction of a cent.
  const margin = hasParts
    ? toCents(holdingsTotal - ledgerInvestedTotal - invested)
    : toCents(result.investmentMargin);
  const parts = !hasParts
    ? []
    : [
        {
          key: "holdings",
          label: (
            <InfoTooltip label={COPY.investmentValueHint}>
              {COPY.investmentValue}
            </InfoTooltip>
          ),
          value: currencyFormatter.format(holdingsTotal),
        },
        {
          key: "ledgers",
          label: (
            <InfoTooltip label={COPY.investedInLedgersHint}>
              {COPY.investedInLedgers}
            </InfoTooltip>
          ),
          subtracted: true,
          value: formatCurrency(ledgerInvestedTotal),
        },
        // What was bought this month comes off the margin; what was sold
        // (#1080) is added back, so a sale never reads as a market loss.
        ...(invested > 0
          ? [
              {
                key: "invested",
                label: (
                  <InfoTooltip label={COPY.alreadyInvestedHint}>
                    {COPY.alreadyInvestedStep}
                  </InfoTooltip>
                ),
                subtracted: true,
                value: formatCurrency(invested),
              },
            ]
          : invested < 0
            ? [
                {
                  key: "sold",
                  label: (
                    <InfoTooltip label={COPY.alreadySoldHint}>
                      {COPY.alreadySoldStep}
                    </InfoTooltip>
                  ),
                  value: formatCurrency(-invested),
                },
              ]
            : []),
      ];

  return (
    // A lone margin is no breakdown, so it isn't announced as one.
    <div
      role={hasParts ? "group" : undefined}
      aria-label={hasParts ? COPY.marginBreakdown : undefined}
    >
      <dl className="divide-y">
        {parts.map(({ key, ...part }) => (
          <WorkedFigureRow key={key} {...part} />
        ))}
        <WorkedFigureRow
          className={hasParts ? TOTAL_ROW : undefined}
          label={
            <InfoTooltip label={COPY.investmentMarginHint}>
              {COPY.investmentMargin}
            </InfoTooltip>
          }
          value={formatSignedCurrency(margin)}
        />
      </dl>
    </div>
  );
}

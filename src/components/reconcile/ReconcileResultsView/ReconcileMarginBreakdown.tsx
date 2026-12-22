"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { TOTAL_ROW } from "@/components/reconcile/ReconcileResultsView/ReconcileCashBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { currencyFormatter, formatSignedCurrency } from "@/lib/formatters";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";
import { cn } from "@/lib/utils";

export interface ReconcileMarginBreakdownProps {
  result: Pick<
    ReconciliationResult,
    "holdingsTotal" | "investmentMargin" | "ledgerInvestedTotal" | "trade"
  >;
}

const minus = (amount: number) =>
  COPY.minusAmount({ amount: currencyFormatter.format(amount) });

/**
 * How the investment margin adds up: what the holdings are worth, less the
 * ledgers' invested balances at the month's start and what was invested this
 * month (#1180). Months closed before the totals were stored show the margin
 * alone. The margin is neutral either way: no colour marks it as good or bad.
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
          value: minus(ledgerInvestedTotal),
        },
        ...(invested > 0
          ? [
              {
                key: "invested",
                label: (
                  <InfoTooltip label={COPY.alreadyInvestedHint}>
                    {COPY.alreadyInvestedStep}
                  </InfoTooltip>
                ),
                value: minus(invested),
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
        {parts.map((part) => (
          <div key={part.key} className="flex justify-between px-4 py-2">
            <dt className="text-muted-foreground">{part.label}</dt>
            <dd className="font-medium whitespace-nowrap tabular-nums">
              {part.value}
            </dd>
          </div>
        ))}
        <div
          className={cn(
            "flex justify-between px-4 py-2",
            hasParts && TOTAL_ROW,
          )}
        >
          <dt className="text-muted-foreground">
            <InfoTooltip label={COPY.investmentMarginHint}>
              {COPY.investmentMargin}
            </InfoTooltip>
          </dt>
          <dd className="font-medium whitespace-nowrap tabular-nums">
            {formatSignedCurrency(margin)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

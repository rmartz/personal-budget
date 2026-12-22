"use client";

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
 * alone. A margin ahead is green; behind is normal, so it gets no warning
 * colour.
 */
export function ReconcileMarginBreakdown({
  result,
}: ReconcileMarginBreakdownProps) {
  const margin = toCents(result.investmentMargin);
  const invested = toCents(result.trade?.alreadyInvestedThisMonth ?? 0);
  const { holdingsTotal, ledgerInvestedTotal } = result;
  const parts =
    holdingsTotal === undefined || ledgerInvestedTotal === undefined
      ? []
      : [
          {
            key: "holdings",
            label: COPY.investmentValue,
            value: currencyFormatter.format(holdingsTotal),
          },
          {
            key: "ledgers",
            label: COPY.investedInLedgers,
            value: minus(ledgerInvestedTotal),
          },
          ...(invested > 0
            ? [
                {
                  key: "invested",
                  label: COPY.alreadyInvestedStep,
                  value: minus(invested),
                },
              ]
            : []),
        ];

  return (
    <div role="group" aria-label={COPY.marginBreakdown}>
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
            parts.length > 0 && TOTAL_ROW,
          )}
        >
          <dt className="text-muted-foreground">{COPY.investmentMargin}</dt>
          <dd
            className={cn(
              "font-medium whitespace-nowrap tabular-nums",
              margin > 0 && "text-green-600 dark:text-green-400",
            )}
          >
            {formatSignedCurrency(margin)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

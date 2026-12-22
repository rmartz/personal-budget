"use client";

import { useId } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import {
  GAP_AMOUNT,
  ReconcileCashBreakdown,
} from "@/components/reconcile/ReconcileResultsView/ReconcileCashBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { ReconcileWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileWorkedFigures";
import { currencyFormatter, formatCurrency } from "@/lib/formatters";
import { cashBreakdown } from "@/lib/reconciliation/cash-breakdown";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { cn } from "@/lib/utils";

export interface ReconcileCashCardProps {
  result: ReconciliationResult;
}

/**
 * What the month's cash comes to at a glance, unallocated cash or a cash gap,
 * with the rows that add up to it collapsed below. A gap is negative and
 * amber; its label keeps the normal colour, with an info tooltip.
 */
export function ReconcileCashCard({ result }: ReconcileCashCardProps) {
  const headingId = useId();
  const breakdown = cashBreakdown(result);
  const { remainder } = breakdown;
  const isGap = remainder.kind === "gap";

  return (
    <section aria-labelledby={headingId} className="rounded-lg border text-sm">
      <h3 id={headingId} className="px-4 pt-3 font-semibold">
        {COPY.cashHeading}
      </h3>
      <dl>
        <div className="flex justify-between px-4 py-2 text-base">
          <dt>
            {isGap ? (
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
            )}
          </dt>
          <dd
            className={cn(
              "font-semibold whitespace-nowrap tabular-nums",
              isGap && GAP_AMOUNT,
            )}
          >
            {isGap
              ? formatCurrency(-remainder.amount)
              : currencyFormatter.format(remainder.amount)}
          </dd>
        </div>
      </dl>
      <ReconcileWorkedFigures headingId={headingId}>
        <ReconcileCashBreakdown breakdown={breakdown} />
      </ReconcileWorkedFigures>
    </section>
  );
}

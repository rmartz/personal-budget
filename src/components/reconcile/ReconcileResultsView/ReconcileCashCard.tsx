"use client";

import { useId } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import {
  GAP_AMOUNT,
  ReconcileCashBreakdown,
} from "@/components/reconcile/ReconcileResultsView/ReconcileCashBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { ReconcileWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileWorkedFigures";
import { remainderTerm } from "@/components/reconcile/ReconcileResultsView/remainder-term";
import { WorkedFigureRow } from "@/components/reconcile/WorkedFigureRow";
import { formatCurrency } from "@/lib/formatters";
import { cashBreakdown } from "@/lib/reconciliation/cash-breakdown";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { cn } from "@/lib/utils";

export interface ReconcileCashCardProps {
  /** What the targets hold for cards. Absent when a closed month can't tell. */
  forCards?: number;
  result: ReconciliationResult;
}

/**
 * What the month's cash comes to at a glance, unallocated cash or a cash gap,
 * with the rows that add up to it collapsed below. A gap is negative and
 * amber; its label keeps the normal colour, with an info tooltip. With
 * deposits scheduled for the Ledgers (#1359) it also shows them: taken off the
 * cash no Ledger holds yet, down to what is unallocated, or under the gap.
 * The Ledgers' money not invested (#1368) is taken off the same way.
 * It says what the Bills just outside the month still need (#1360).
 */
export function ReconcileCashCard({
  forCards,
  result,
}: ReconcileCashCardProps) {
  const headingId = useId();
  const breakdown = cashBreakdown(result, forCards);
  const { notInvested, remainder, scheduled, unallocated } = breakdown;
  const left = remainderTerm(breakdown);
  const hasOwnLines = scheduled !== undefined || notInvested !== undefined;
  const nearbyInvested = result.nearbyBills?.invested ?? 0;
  const nearbyNotCovered = result.nearbyBills?.notCovered ?? 0;
  const isGap = remainder.kind === "gap";
  const scheduledRow = scheduled !== undefined && (
    <WorkedFigureRow
      label={
        <InfoTooltip label={COPY.scheduledForLedgersHint}>
          {COPY.scheduledForLedgers}
        </InfoTooltip>
      }
      // A gap isn't what they come out of, so there they only stand beside it.
      subtracted={!isGap}
      value={formatCurrency(scheduled.amount)}
    />
  );

  return (
    <section aria-labelledby={headingId} className="rounded-lg border text-sm">
      <h3 id={headingId} className="px-4 pt-3 font-semibold">
        {COPY.cashHeading}
      </h3>
      <dl>
        {hasOwnLines && !isGap && (
          <>
            <WorkedFigureRow
              label={<InfoTooltip label={left.hint}>{left.label}</InfoTooltip>}
              value={formatCurrency(remainder.amount)}
            />
            {scheduledRow}
            {notInvested !== undefined && (
              <WorkedFigureRow
                label={
                  <InfoTooltip label={COPY.notInvestedHint}>
                    {COPY.notInvested}
                  </InfoTooltip>
                }
                subtracted
                value={formatCurrency(notInvested)}
              />
            )}
          </>
        )}
        <div className="flex justify-between px-4 py-2 text-base">
          <dt>
            {isGap ? (
              <InfoTooltip
                label={COPY.cashGapHint({
                  amount: formatCurrency(remainder.amount),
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
              "font-semibold whitespace-nowrap",
              isGap && GAP_AMOUNT,
            )}
          >
            {isGap
              ? formatCurrency(-remainder.amount)
              : formatCurrency(unallocated)}
          </dd>
        </div>
        {isGap && scheduledRow}
      </dl>
      {scheduled !== undefined && scheduled.notCovered > 0 && (
        <p className="px-4 pb-3 text-muted-foreground">
          {COPY.notCovered({ amount: formatCurrency(scheduled.notCovered) })}
        </p>
      )}
      {nearbyInvested > 0 && (
        <p className="px-4 pb-3 text-muted-foreground">
          {COPY.nearbyInvested({ amount: formatCurrency(nearbyInvested) })}
        </p>
      )}
      {nearbyNotCovered > 0 && (
        <p className="px-4 pb-3 text-muted-foreground">
          {COPY.nearbyNotCovered({ amount: formatCurrency(nearbyNotCovered) })}
        </p>
      )}
      <ReconcileWorkedFigures headingId={headingId}>
        <ReconcileCashBreakdown breakdown={breakdown} />
      </ReconcileWorkedFigures>
    </section>
  );
}

"use client";

import { useId } from "react";

import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { ReconcileTradeBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileTradeBreakdown";
import { ReconcileWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileWorkedFigures";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { currencyFormatter, formatSignedCurrency } from "@/lib/formatters";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";
import { tradeSteps } from "@/lib/reconciliation/trade-steps";
import { cn } from "@/lib/utils";

export interface ReconcileInvestmentsCardProps {
  holdings: Pick<InvestmentAccount, "id" | "name">[];
  posture: Posture;
  result: ReconciliationResult;
}

/**
 * The month's trade at a glance (to invest, to sell, or none) and how to buy
 * it by holding, with the figures behind it collapsed below: the posture, the
 * ledgers' target, the margin, and the steps that add up to the trade.
 */
export function ReconcileInvestmentsCard({
  holdings,
  posture,
  result,
}: ReconcileInvestmentsCardProps) {
  const headingId = useId();
  // Older saved months can hold a fraction of a cent, which isn't a trade.
  const trade = toCents(result.recommendedInvestment);
  const outcome =
    trade > 0 ? COPY.toInvest : trade < 0 ? COPY.toSell : COPY.noTrade;
  // Signed: ahead of the ledgers' invested balances, or short of them. Being
  // short is normal, so it gets no warning colour.
  const margin = toCents(result.investmentMargin);
  const steps = tradeSteps(result.trade);
  const figures = [
    { label: COPY.posture, value: COPY.postureLabels[posture] },
    // What the ledgers call for this month, their net change in invested
    // money. When the steps show, it is already their first row.
    ...(steps
      ? []
      : [
          {
            label: COPY.ledgerTradesStep,
            value: formatSignedCurrency(toCents(result.grossInvestmentTarget)),
          },
        ]),
    {
      className: margin > 0 ? "text-green-600 dark:text-green-400" : undefined,
      label: COPY.investmentMargin,
      value: formatSignedCurrency(margin),
    },
  ];
  const allocations = result.holdingAllocations
    .filter((a) => a.allocatedAmount > 0)
    .map((a) => ({
      amount: a.allocatedAmount,
      id: a.accountId,
      name:
        holdings.find((h) => h.id === a.accountId)?.name ?? COPY.deletedHolding,
    }));

  return (
    <section aria-labelledby={headingId} className="rounded-lg border text-sm">
      <h3 id={headingId} className="px-4 pt-3 font-semibold">
        {COPY.investmentsHeading}
      </h3>
      <dl>
        <div className="flex justify-between px-4 py-2 text-base">
          <dt>{outcome}</dt>
          <dd className="font-semibold whitespace-nowrap tabular-nums">
            {trade !== 0 && currencyFormatter.format(Math.abs(trade))}
          </dd>
        </div>
      </dl>
      {allocations.length > 0 && (
        <div className="border-t px-4 py-2">
          <h4 className="mb-1 font-medium">{COPY.allocationsHeading}</h4>
          <ul aria-label={COPY.allocationsHeading} className="space-y-1">
            {allocations.map((allocation) => (
              <li key={allocation.id} className="flex justify-between">
                <span>{allocation.name}</span>
                <span className="tabular-nums">
                  {currencyFormatter.format(allocation.amount)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <ReconcileWorkedFigures headingId={headingId}>
        <dl className="divide-y">
          {figures.map((figure) => (
            <div key={figure.label} className="flex justify-between px-4 py-2">
              <dt className="text-muted-foreground">{figure.label}</dt>
              <dd
                className={cn(
                  "font-medium whitespace-nowrap tabular-nums",
                  figure.className,
                )}
              >
                {figure.value}
              </dd>
            </div>
          ))}
        </dl>
        {steps && <ReconcileTradeBreakdown steps={steps} />}
      </ReconcileWorkedFigures>
    </section>
  );
}

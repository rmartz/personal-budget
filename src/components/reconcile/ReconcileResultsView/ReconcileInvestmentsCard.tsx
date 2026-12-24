"use client";

import { useId } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { ReconcileMarginBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileMarginBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { ReconcileTradeBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileTradeBreakdown";
import { ReconcileWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileWorkedFigures";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { currencyFormatter } from "@/lib/formatters";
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
 * it by holding, with the figures behind it collapsed below: how the
 * investment margin adds up, then the steps that add up to the trade, with the
 * posture just above it.
 */
export function ReconcileInvestmentsCard({
  holdings,
  posture,
  result,
}: ReconcileInvestmentsCardProps) {
  const headingId = useId();
  // Older saved months can hold a fraction of a cent, which isn't a trade.
  const trade = toCents(result.recommendedInvestment);
  const traded = toCents(result.trade?.alreadyInvestedThisMonth ?? 0) !== 0;
  const amount = currencyFormatter.format(Math.abs(trade));
  const outcome =
    trade > 0
      ? COPY.tradeBuy({ amount })
      : trade < 0
        ? COPY.tradeSell({ amount })
        : // After the month's recorded trades, none is left, not none needed.
          traded
          ? COPY.noTradeAfterRecorded
          : COPY.noTrade;
  // A result says what it means; only one left after recorded trades needs it.
  const outcomeHint = !traded
    ? undefined
    : trade === 0
      ? COPY.noTradeAfterRecordedHint
      : COPY.tradeLeftHint;
  const steps = tradeSteps(result.trade);
  // A shortfall the holdings can't cover sells every one of them (#1213),
  // whichever posture set the sale. A sale the ledgers or the posture made
  // larger than the holdings, with cash short by less, isn't the shortfall's.
  const shortBy = -(result.trade?.freeCash ?? 0);
  const shortfall =
    steps?.limit?.by === "holdings" &&
    shortBy > 0 &&
    shortBy >= steps.limit.amount
      ? shortBy
      : undefined;
  // A buy's split, or a sale's (#1193): what to buy or sell of each holding.
  const split =
    trade > 0 ? result.holdingAllocations : (result.holdingSales ?? []);
  const splitHeading = trade > 0 ? COPY.allocationsHeading : COPY.salesHeading;
  const allocations = split
    .filter((a) => toCents(a.allocatedAmount) > 0)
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
          <dt>
            <InfoTooltip label={COPY.tradeThisMonthHint}>
              {COPY.tradeThisMonth}
            </InfoTooltip>
          </dt>
          <dd
            className={cn(
              "whitespace-nowrap tabular-nums",
              // Nothing left after the month's trades isn't a figure to stand out.
              !(trade === 0 && traded) && "font-semibold",
            )}
          >
            {outcomeHint === undefined ? (
              outcome
            ) : (
              <InfoTooltip label={outcomeHint}>{outcome}</InfoTooltip>
            )}
          </dd>
        </div>
      </dl>
      {allocations.length > 0 && (
        <div className="border-t px-4 py-2">
          <h4 className="mb-1 font-medium">{splitHeading}</h4>
          <ul aria-label={splitHeading} className="space-y-1">
            {allocations.map((allocation) => (
              <li key={allocation.id} className="flex justify-between">
                <span>{allocation.name}</span>
                <span className="tabular-nums">
                  {currencyFormatter.format(allocation.amount)}
                </span>
              </li>
            ))}
          </ul>
          {shortfall !== undefined && (
            <p className="mt-2 text-muted-foreground">
              {COPY.sellsEveryHolding({
                amount: currencyFormatter.format(shortfall),
              })}
            </p>
          )}
        </div>
      )}
      <ReconcileWorkedFigures headingId={headingId}>
        <ReconcileMarginBreakdown result={result} />
        <ReconcileTradeBreakdown
          ledgerTrades={result.grossInvestmentTarget}
          posture={posture}
          steps={steps}
        />
      </ReconcileWorkedFigures>
    </section>
  );
}

"use client";

import { useId } from "react";

import { InfoTooltip } from "@/components/info-tooltip";
import { ReconcileMarginBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileMarginBreakdown";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { ReconcileTradeBreakdown } from "@/components/reconcile/ReconcileResultsView/ReconcileTradeBreakdown";
import { limitHintOf } from "@/components/reconcile/ReconcileResultsView/ReconcileTradeLimitRows";
import { ReconcileWorkedFigures } from "@/components/reconcile/ReconcileResultsView/ReconcileWorkedFigures";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { formatCurrency } from "@/lib/formatters";
import { isShortfallSale } from "@/lib/reconciliation/posture-trade";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";
import { tradeSteps } from "@/lib/reconciliation/trade-steps";
import { cn } from "@/lib/utils";

export interface ReconcileInvestmentsCardProps {
  holdings: Pick<InvestmentAccount, "id" | "name">[];
  /** The month has closed, so a missing balance can no longer be entered. */
  isClosed?: boolean;
  posture: Posture;
  result: ReconciliationResult;
}

/**
 * The month's trade at a glance (to invest, to sell, or none) and how to buy
 * it by holding, with the figures behind it collapsed below: how the investment
 * margin adds up, then the steps that add up to the trade, with the posture
 * just above it. A note says when cash covered a sale or part of one, when a buy
 * is or may be already held, and what Conservative leaves for that reason
 * (#1432).
 */
export function ReconcileInvestmentsCard({
  holdings,
  isClosed = false,
  posture,
  result,
}: ReconcileInvestmentsCardProps) {
  const headingId = useId();
  // Older saved months can hold a fraction of a cent, which isn't a trade.
  const trade = toCents(result.recommendedInvestment);
  const traded = toCents(result.trade?.alreadyInvestedThisMonth ?? 0) !== 0;
  const amount = formatCurrency(Math.abs(trade));
  const outcome =
    trade > 0
      ? COPY.tradeBuy({ amount })
      : trade < 0
        ? COPY.tradeSell({ amount })
        : // After the month's recorded trades, none is left, not none needed.
          traded
          ? COPY.noTradeAfterRecorded
          : COPY.noTrade;
  const steps = tradeSteps(result.trade);
  // A result says what it means, except one left after recorded trades and one
  // a limit left nothing of, such as cash scheduled for the Ledgers (#1359).
  const outcomeHint =
    trade === 0 && steps?.limit
      ? limitHintOf(steps.limit)
      : !traded
        ? undefined
        : trade === 0
          ? COPY.noTradeAfterRecordedHint
          : COPY.tradeLeftHint;
  // A shortfall the holdings can't cover sells every one of them (#1213).
  const sellsEvery = steps?.sellsEveryHolding;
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
              "whitespace-nowrap",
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
      {steps !== undefined && steps.saleCovered > 0 && (
        <p className="px-4 pb-3 text-muted-foreground">
          {COPY.coveredByCash({ amount: formatCurrency(steps.saleCovered) })}
        </p>
      )}
      {result.trade?.buyAlreadyHeld !== undefined &&
        !isShortfallSale(result.trade) && (
          <p className="px-4 pb-3 text-muted-foreground">
            {COPY.alreadyHeld({
              amount: formatCurrency(result.trade.buyAlreadyHeld),
            })}
          </p>
        )}
      {result.trade?.buyMayBeHeld !== undefined && (
        <p className="px-4 pb-3 text-muted-foreground">
          {(isClosed ? COPY.alreadyHeldUnsureClosed : COPY.alreadyHeldUnsure)({
            amount: formatCurrency(result.trade.buyMayBeHeld),
          })}
        </p>
      )}
      {result.trade?.kept !== undefined && (
        <p className="px-4 pb-3 text-muted-foreground">
          {COPY.kept({ amount: formatCurrency(result.trade.kept) })}
        </p>
      )}
      {allocations.length > 0 && (
        <div className="border-t px-4 py-2">
          <h4 className="mb-1 font-medium">{splitHeading}</h4>
          <ul aria-label={splitHeading} className="space-y-1">
            {allocations.map((allocation) => (
              <li key={allocation.id} className="flex justify-between">
                <span>{allocation.name}</span>
                <span>{formatCurrency(allocation.amount)}</span>
              </li>
            ))}
          </ul>
          {sellsEvery !== undefined && (
            <p className="mt-2 text-muted-foreground">
              {COPY.sellsEveryHolding({
                amount: formatCurrency(sellsEvery.shortfall),
                stillShort: formatCurrency(sellsEvery.stillShort),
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

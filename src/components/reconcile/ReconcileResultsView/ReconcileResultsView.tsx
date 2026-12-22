"use client";

import { ReconcileCashCard } from "@/components/reconcile/ReconcileResultsView/ReconcileCashCard";
import { ReconcileInvestmentsCard } from "@/components/reconcile/ReconcileResultsView/ReconcileInvestmentsCard";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import { ReconcileTierTransfersView } from "@/components/reconcile/ReconcileTierTransfersView";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { currencyFormatter } from "@/lib/formatters";
import { plannedTierTargets } from "@/lib/reconciliation/planned-tier-targets";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";
import {
  buyFunding,
  transfersNeedSale,
} from "@/lib/reconciliation/trade-funding";

export interface ReconcileResultsViewProps {
  /** Bills counted at their expected amount because none was entered. */
  estimatedBillCount?: number;
  holdings: Pick<InvestmentAccount, "id" | "name">[];
  posture: Posture;
  result: ReconciliationResult;
}

// The note under the tiers table saying its targets are lowered by a gap.
const GAP_NOTE_ID = "reconcile-gap-note";

export function ReconcileResultsView({
  estimatedBillCount = 0,
  holdings,
  posture,
  result,
}: ReconcileResultsViewProps) {
  const hasGap = result.cashGap > 0;
  // Older saved months can hold a fraction of a cent, which isn't a trade.
  const trade = toCents(result.recommendedInvestment);
  const isSell = trade < 0;
  const isBuy = trade > 0;
  const tradeAmount = Math.abs(trade);
  const tradeHint = isBuy
    ? COPY.buyHint[buyFunding(result)]
    : COPY.sellHint[
        transfersNeedSale(result) ? "beforeTransfers" : "inAnyOrder"
      ];
  // The targets to plan around: lowered by any gap, so they add up to the cash
  // there is. The Cash card's figures keep the full targets, so the gap shows
  // there.
  const planned = plannedTierTargets(result);
  // Transfers fill Everyday and Savings; with none to make in a gap month,
  // one of them still short of its lowered target means there was nothing to
  // move to it. Without a gap the transfers always reach the targets.
  const belowTarget =
    hasGap &&
    (toCents(result.cashBalances.shortTerm) < toCents(planned.shortTerm) ||
      toCents(result.cashBalances.reserve) < toCents(planned.reserve));
  const tiers = [
    {
      current: result.cashBalances.shortTerm,
      label: COPY.shortTerm,
      target: planned.shortTerm,
    },
    {
      current: result.cashBalances.reserve,
      label: COPY.reserve,
      target: planned.reserve,
    },
    {
      current: result.cashBalances.longTerm,
      label: COPY.longTerm,
      target: planned.longTerm,
    },
  ];

  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold">{COPY.heading}</h2>
      {estimatedBillCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {COPY.estimatedBills(estimatedBillCount)}
        </p>
      )}

      {/* Side by side only where the column is wide enough for both. */}
      <div className="@container">
        <div className="grid gap-4 @3xl:grid-cols-2">
          <ReconcileInvestmentsCard
            holdings={holdings}
            posture={posture}
            result={result}
          />
          <ReconcileCashCard result={result} />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">
          {COPY.tierTargetsHeading}
        </h3>
        <table
          aria-describedby={hasGap ? GAP_NOTE_ID : undefined}
          className="w-full text-sm"
        >
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-normal">{COPY.tier}</th>
              <th className="py-1 text-right font-normal">{COPY.current}</th>
              <th className="py-1 text-right font-normal">{COPY.target}</th>
            </tr>
          </thead>
          <tbody>
            {tiers.map((tier) => (
              <tr key={tier.label} className="border-t">
                <td className="py-1">{tier.label}</td>
                <td className="py-1 text-right tabular-nums">
                  {currencyFormatter.format(tier.current)}
                </td>
                <td className="py-1 text-right tabular-nums">
                  {currencyFormatter.format(tier.target)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(isBuy || isSell) && (
          <p className="mt-2 text-sm text-muted-foreground">
            {tradeHint(currencyFormatter.format(tradeAmount))}
          </p>
        )}
        {hasGap && (
          <p id={GAP_NOTE_ID} className="mt-2 text-sm text-muted-foreground">
            {COPY.gapHint({ amount: currencyFormatter.format(result.cashGap) })}
          </p>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">{COPY.transfersHeading}</h3>
        <ReconcileTierTransfersView
          belowTarget={belowTarget}
          trade={isBuy ? "buy" : isSell ? "sell" : "none"}
          transfers={result.tierTransfers}
        />
      </div>
    </section>
  );
}

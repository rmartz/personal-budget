"use client";

import { ReconcileAccountTransfersView } from "@/components/reconcile/ReconcileAccountTransfersView";
import { ReconcileCashTiersView } from "@/components/reconcile/ReconcileCashTiersView";
import {
  foldEmptyTiers,
  tierCashAfterTrades,
} from "@/components/reconcile/ReconcileResultsView/cash-tiers";
import { ReconcileCashCard } from "@/components/reconcile/ReconcileResultsView/ReconcileCashCard";
import { ReconcileInvestmentsCard } from "@/components/reconcile/ReconcileResultsView/ReconcileInvestmentsCard";
import { RECONCILE_RESULTS_VIEW_COPY as COPY } from "@/components/reconcile/ReconcileResultsView/ReconcileResultsView.copy";
import {
  recordedHoldingNote,
  tradeNote,
} from "@/components/reconcile/ReconcileResultsView/trade-note";
import { ReconcileTierTransfersView } from "@/components/reconcile/ReconcileTierTransfersView";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import {
  type ReconciliationAccount,
  ReconciliationAccountTier,
} from "@/lib/firebase/schema/reconciliation-accounts";
import { formatCurrency } from "@/lib/formatters";
import { plannedTierTargets } from "@/lib/reconciliation/planned-tier-targets";
import type { ReconciliationResult } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface ReconcileResultsViewProps {
  /** Entered balances by account id. */
  accountBalances?: Record<string, number | undefined>;
  /** Names by id: the month's accounts, or a closed month's snapshot rows. */
  accounts?: Pick<ReconciliationAccount, "id" | "name">[];
  /** What Everyday holds for each account's Bills. Absent once closed. */
  billTotals?: Record<string, number>;
  /** The card statements each account pays. Absent for a closed month. */
  cardTotals?: Record<string, number>;
  /** Bill payments counted at their Bill's estimate. */
  estimatedBillCount?: number;
  /** What the targets hold for cards. Absent when a closed month can't tell. */
  forCards?: number;
  holdings: Pick<InvestmentAccount, "id" | "name">[];
  /** The month has closed, so nothing more can be entered for it. */
  isClosed?: boolean;
  posture: Posture;
  /** The cards' pending charges each account holds. Absent once closed. */
  reserveTotals?: Record<string, number>;
  result: ReconciliationResult;
}

// The note under the tiers table saying its targets are lowered by a gap.
const GAP_NOTE_ID = "reconcile-gap-note";

export function ReconcileResultsView({
  accountBalances = {},
  accounts = [],
  billTotals,
  cardTotals,
  estimatedBillCount = 0,
  forCards,
  holdings,
  isClosed = false,
  posture,
  reserveTotals,
  result,
}: ReconcileResultsViewProps) {
  const hasGap = result.cashGap > 0;
  // Older saved months can hold a fraction of a cent, which isn't a trade.
  const trade = toCents(result.recommendedInvestment);
  const isSell = trade < 0;
  const isBuy = trade > 0;
  const tradeAmount = Math.abs(trade);
  const tradeKind = isBuy ? "buy" : isSell ? "sell" : "none";
  const tradeSentences = tradeNote({ accountBalances, accounts, result });
  const holdingSentences = recordedHoldingNote(holdings, result);
  // The targets to plan around: lowered by any gap, so they add up to the cash
  // there is. The Cash card's figures keep the full targets, so the gap shows
  // there.
  const planned = plannedTierTargets(result);
  // A tier with no accounts shows inside the tier that keeps its target.
  const tiers = foldEmptyTiers(
    [
      {
        current: result.cashBalances.shortTerm,
        label: COPY.shortTerm,
        target: planned.shortTerm,
        tier: ReconciliationAccountTier.ShortTerm,
      },
      {
        current: result.cashBalances.reserve,
        label: COPY.reserve,
        target: planned.reserve,
        tier: ReconciliationAccountTier.Reserve,
      },
      {
        current: result.cashBalances.longTerm,
        label: COPY.longTerm,
        target: planned.longTerm,
        tier: ReconciliationAccountTier.LongTerm,
      },
    ],
    result.accountTargets,
    result.primaryAccountId,
  );

  // Transfers fill Everyday and Savings; with none to make in a gap month,
  // one of them still short of its lowered target means there was nothing to
  // move to it. Without a gap the transfers always reach the targets. A tier
  // with no accounts has nothing to fill (#1213); a month closed before
  // account targets, or their tiers, were stored counts every tier.
  const targets = result.accountTargets;
  const hasAccounts = (tier: ReconciliationAccountTier) =>
    targets === undefined ||
    targets.some((t) => t.tier === undefined || t.tier === tier);
  // Each tier counts after its share of the trades, as its target does.
  const belowTarget =
    hasGap &&
    ((hasAccounts(ReconciliationAccountTier.ShortTerm) &&
      tierCashAfterTrades(result, ReconciliationAccountTier.ShortTerm) <
        toCents(planned.shortTerm)) ||
      (hasAccounts(ReconciliationAccountTier.Reserve) &&
        tierCashAfterTrades(result, ReconciliationAccountTier.Reserve) <
          toCents(planned.reserve)));

  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold">{COPY.heading}</h2>
      {estimatedBillCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {COPY.estimatedExpenses(estimatedBillCount)}
        </p>
      )}

      {/* Side by side only where the column is wide enough for both. */}
      <div className="@container">
        <div className="grid gap-4 @3xl:grid-cols-2">
          <ReconcileInvestmentsCard
            isClosed={isClosed}
            holdings={holdings}
            posture={posture}
            result={result}
          />
          <ReconcileCashCard forCards={forCards} result={result} />
        </div>
        {holdingSentences.length > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {holdingSentences.join(" ")}
          </p>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">
          {COPY.tierTargetsHeading}
        </h3>
        <ReconcileCashTiersView
          accountBalances={accountBalances}
          accountTargets={result.accountTargets}
          accounts={accounts}
          billTotals={billTotals}
          cardTotals={cardTotals}
          describedBy={hasGap ? GAP_NOTE_ID : undefined}
          primaryAccountId={result.primaryAccountId}
          primaryInferred={result.primaryInferred}
          reserveTotals={reserveTotals}
          tiers={tiers}
        />
        {tradeSentences.length > 0 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {tradeSentences.map((sentence, i) => (
              <span key={i}>
                {i > 0 && " "}
                {sentence}
              </span>
            ))}
          </p>
        )}
        {hasGap && (
          <p id={GAP_NOTE_ID} className="mt-2 text-sm text-muted-foreground">
            {COPY.gapHint({ amount: formatCurrency(result.cashGap) })}
          </p>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">{COPY.transfersHeading}</h3>
        {result.accountTransfers !== undefined &&
        result.primaryAccountId !== undefined ? (
          <ReconcileAccountTransfersView
            accounts={accounts}
            belowTarget={belowTarget}
            primaryAccountId={result.primaryAccountId}
            primaryInferred={result.primaryInferred}
            trade={tradeKind}
            tradeAccountId={result.tradeAccountId}
            tradeAmount={tradeAmount}
            tradeSettlements={result.tradeSettlements}
            transfers={result.accountTransfers}
          />
        ) : (
          <ReconcileTierTransfersView
            belowTarget={belowTarget}
            trade={tradeKind}
            transfers={result.tierTransfers}
          />
        )}
      </div>
    </section>
  );
}

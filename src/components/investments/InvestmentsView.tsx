"use client";

import Link from "next/link";

import { PageBreadcrumb } from "@/components/breadcrumb/PageBreadcrumb";
import { AllocationDashboardView } from "@/components/investments/AllocationDashboardView";
import {
  INVESTMENTS_VIEW_COPY,
  TARGET_ALLOCATION_COPY,
} from "@/components/investments/copy";
import { HoldingSplitView } from "@/components/investments/HoldingSplitView";
import { MissingInputsCard } from "@/components/investments/MissingInputsCard";
import { MonthlyAggregationSummaryView } from "@/components/investments/MonthlyAggregationSummaryView";
import { PostureCard } from "@/components/investments/PostureCard";
import { RecommendationCard } from "@/components/investments/RecommendationCard";
import { TradesThisMonthCard } from "@/components/investments/TradesThisMonthCard";
import { SectionHeader } from "@/components/section-header/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { InvestmentTrade } from "@/lib/firebase/schema/investment-trades";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { formatCurrency } from "@/lib/formatters";
import {
  computeCurrentAllocation,
  type HoldingSnapshot,
} from "@/lib/reconciliation/current-allocation";
import type { InvestmentsSummary } from "@/lib/reconciliation/investments-summary";
import type { LedgerMonthFigures } from "@/lib/reconciliation/ledger-month-figures";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface InvestmentsViewProps {
  accounts: InvestmentAccount[];
  /** This month's stored values are loaded, for each holding's Update value. */
  canUpdateValue?: boolean;
  /** The latest stored holding balances; undefined until a month has any. */
  holdingSnapshot?: HoldingSnapshot;
  isLoading: boolean;
  isSavingPosture?: boolean;
  ledgerFigures: LedgerMonthFigures[];
  loadFailed?: boolean;
  onAddHolding: () => void;
  onDeleteHolding: (holding: InvestmentAccount) => void;
  onDeleteTrade: (trade: InvestmentTrade) => void;
  onEditHolding: (holding: InvestmentAccount) => void;
  /** Opens the dialog that records this month's trades (#1080). */
  onRecordTrades: () => void;
  /** Opens this month's value for a holding (#993). */
  onUpdateHoldingValue: (holding: InvestmentAccount) => void;
  /** The holdings with a value recorded this month. */
  recordedHoldingIds?: ReadonlySet<string>;
  onPostureChange: (posture: Posture) => void;
  posture: Posture;
  postureError?: string;
  /** The figures shown are the last good ones and may be out of date. */
  refreshFailed?: boolean;
  /** Ledger deposits the figures don't count yet (#1359). */
  scheduledDeposits?: number;
  summary: InvestmentsSummary;
  /** A recorded trade couldn't be deleted. */
  tradeDeleteError?: string;
  /** The trades recorded this month, in the order to list them. */
  tradesThisMonth: InvestmentTrade[];
}

export function InvestmentsView({
  accounts,
  canUpdateValue = false,
  holdingSnapshot,
  isLoading,
  isSavingPosture = false,
  ledgerFigures,
  loadFailed = false,
  onAddHolding,
  onDeleteHolding,
  onDeleteTrade,
  onEditHolding,
  onPostureChange,
  onRecordTrades,
  onUpdateHoldingValue,
  recordedHoldingIds,
  posture,
  postureError,
  refreshFailed = false,
  scheduledDeposits = 0,
  summary,
  tradeDeleteError,
  tradesThisMonth,
}: InvestmentsViewProps) {
  const hasLedgers = ledgerFigures.length > 0;
  const hasAccounts = accounts.length > 0;
  const allocation = computeCurrentAllocation(accounts, holdingSnapshot);
  const { recommendation } = summary;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <PageBreadcrumb current={INVESTMENTS_VIEW_COPY.title} />
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="h-32 animate-pulse rounded bg-muted" />
          <div className="h-32 animate-pulse rounded bg-muted" />
        </div>
        <div className="h-48 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb current={INVESTMENTS_VIEW_COPY.title} />
      <SectionHeader
        actions={
          !loadFailed && (
            // The page's create buttons sit beside its title (#1079). Add
            // holding is filled while there are none, as it is the next step;
            // trades can be recorded once there is a holding to trade.
            <>
              {hasAccounts && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onRecordTrades}
                >
                  {INVESTMENTS_VIEW_COPY.recordTradesButton}
                </Button>
              )}
              <Button
                type="button"
                variant={hasAccounts ? "outline" : "default"}
                size="sm"
                onClick={onAddHolding}
              >
                {TARGET_ALLOCATION_COPY.addButton}
              </Button>
            </>
          )
        }
      >
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {INVESTMENTS_VIEW_COPY.title}
          </h1>
          <p className="text-sm text-muted-foreground">
            {INVESTMENTS_VIEW_COPY.tagline}
          </p>
          {!loadFailed && hasLedgers && (
            <p className="mt-1 text-sm text-muted-foreground">
              {INVESTMENTS_VIEW_COPY.titleSummary(
                formatCurrency(summary.totalInvested),
                ledgerFigures.length,
              )}
            </p>
          )}
        </div>
      </SectionHeader>

      {loadFailed && (
        <Card>
          <CardContent role="alert" className="pt-6 text-sm text-destructive">
            {INVESTMENTS_VIEW_COPY.loadFailed}
          </CardContent>
        </Card>
      )}

      {refreshFailed && (
        <Card>
          <CardContent role="alert" className="pt-6 text-sm text-destructive">
            {INVESTMENTS_VIEW_COPY.refreshFailed}
          </CardContent>
        </Card>
      )}

      {!loadFailed && scheduledDeposits > 0 && (
        <p className="text-sm text-muted-foreground">
          {INVESTMENTS_VIEW_COPY.scheduledDeposits({
            amount: formatCurrency(scheduledDeposits),
          })}
        </p>
      )}

      {!loadFailed && !hasLedgers && scheduledDeposits === 0 && (
        <Card>
          <CardContent className="pt-6 text-sm">
            <Link href="/ledgers" className="text-primary hover:underline">
              {INVESTMENTS_VIEW_COPY.ledgersUnused}
            </Link>
          </CardContent>
        </Card>
      )}

      {!loadFailed && (
        <PostureCard
          cashShort={
            !("missing" in recommendation) &&
            recommendation.trade?.rule === "cashShortfall" &&
            recommendation.trade.cashGap > 0
          }
          error={postureError}
          isSaving={isSavingPosture}
          onPostureChange={onPostureChange}
          posture={posture}
          tradeByPosture={
            hasLedgers && !("missing" in recommendation)
              ? recommendation.tradeByPosture
              : undefined
          }
          tradedThisMonth={
            !("missing" in recommendation) &&
            toCents(recommendation.trade?.alreadyInvestedThisMonth ?? 0) !== 0
          }
        />
      )}

      {!loadFailed &&
        hasLedgers &&
        ("missing" in recommendation ? (
          <MissingInputsCard
            buysTotal={summary.buysTotal}
            missing={recommendation.missing}
            sellsTotal={summary.sellsTotal}
          />
        ) : (
          <RecommendationCard
            buysTotal={summary.buysTotal}
            recommendedAmount={recommendation.recommendedAmount}
            sellsTotal={summary.sellsTotal}
            trade={recommendation.trade}
          />
        ))}

      {!loadFailed && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <AllocationDashboardView
            accounts={accounts}
            allocation={allocation}
            canUpdateValue={canUpdateValue}
            onDelete={onDeleteHolding}
            onEdit={onEditHolding}
            onUpdateValue={onUpdateHoldingValue}
            recordedHoldingIds={recordedHoldingIds}
          />
          {hasLedgers && hasAccounts && !("missing" in recommendation) && (
            <HoldingSplitView
              isBuy={recommendation.recommendedAmount > 0}
              rows={recommendation.holdingSplit}
            />
          )}
        </div>
      )}

      {!loadFailed && hasAccounts && (
        <TradesThisMonthCard
          deleteError={tradeDeleteError}
          holdingNames={new Map(accounts.map(({ id, name }) => [id, name]))}
          onDelete={onDeleteTrade}
          trades={tradesThisMonth}
        />
      )}

      {!loadFailed && hasLedgers && (
        <MonthlyAggregationSummaryView rows={ledgerFigures} />
      )}
    </div>
  );
}

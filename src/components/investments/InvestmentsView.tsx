"use client";

import Link from "next/link";

import { Card, CardContent } from "@/components/ui/card";
import type {
  InvestmentAccount,
  Posture,
} from "@/lib/firebase/schema/investments";
import { currencyFormatter } from "@/lib/formatters";
import type { InvestmentsSummary } from "@/lib/reconciliation/investments-summary";

import { AllocationDashboardView } from "./AllocationDashboardView";
import { INVESTMENTS_VIEW_COPY } from "./copy";
import { HoldingSplitView } from "./HoldingSplitView";
import { MonthlyAggregationSummaryView } from "./MonthlyAggregationSummaryView";
import { PostureCard } from "./PostureCard";
import { RecommendationCard } from "./RecommendationCard";

export interface InvestmentsViewProps {
  accounts: InvestmentAccount[];
  isLoading: boolean;
  posture: Posture;
  summary: InvestmentsSummary;
}

export function InvestmentsView({
  accounts,
  isLoading,
  posture,
  summary,
}: InvestmentsViewProps) {
  const hasLedgers = summary.ledgerRows.length > 0;
  const hasAccounts = accounts.length > 0;

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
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
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {INVESTMENTS_VIEW_COPY.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {INVESTMENTS_VIEW_COPY.titleSummary(
            currencyFormatter.format(summary.totalInvested),
            summary.ledgerRows.length,
          )}
        </p>
      </div>

      {hasAccounts && hasLedgers ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <RecommendationCard
              buysTotal={summary.buysTotal}
              recommendedAmount={summary.recommendedAmount}
              sellsTotal={summary.sellsTotal}
              margin={summary.margin}
            />
            <PostureCard posture={posture} margin={summary.margin} />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <AllocationDashboardView accounts={accounts} />
            <HoldingSplitView rows={summary.holdingSplit} />
          </div>
          <MonthlyAggregationSummaryView
            rows={summary.ledgerRows}
            totalLedgerCount={summary.ledgerRows.length}
          />
        </>
      ) : (
        <Card>
          <CardContent className="flex flex-col gap-2 text-sm text-muted-foreground">
            {!hasAccounts && (
              <p>{INVESTMENTS_VIEW_COPY.noInvestmentAccounts}</p>
            )}
            {!hasLedgers && (
              <p>
                <Link href="/ledgers" className="text-primary hover:underline">
                  {INVESTMENTS_VIEW_COPY.noLedgers}
                </Link>
              </p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

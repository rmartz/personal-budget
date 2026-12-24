"use client";

import { PageContainer } from "@/components/app-shell/PageContainer";
import {
  AccountsCard,
  type AccountsCardProps,
} from "@/components/dashboard/DashboardView/AccountsCard";
import {
  AnnuitiesCard,
  type AnnuitiesCardProps,
} from "@/components/dashboard/DashboardView/AnnuitiesCard";
import { DASHBOARD_VIEW_COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import {
  ExpensesCard,
  type ExpensesCardProps,
} from "@/components/dashboard/DashboardView/ExpensesCard";
import {
  GoalsCard,
  type GoalsCardProps,
} from "@/components/dashboard/DashboardView/GoalsCard";
import {
  InvestmentsCard,
  type InvestmentsCardProps,
} from "@/components/dashboard/DashboardView/InvestmentsCard";
import {
  LedgersCards,
  type LedgersCardsProps,
} from "@/components/dashboard/DashboardView/LedgersCards";
import {
  ReconcileCard,
  type ReconcileCardProps,
} from "@/components/dashboard/DashboardView/ReconcileCard";
import { useDashboardHold } from "@/components/dashboard/DashboardView/use-dashboard-hold";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Each area's figures, loading and failing on their own. */
export interface DashboardViewProps {
  accounts: AccountsCardProps;
  annuities: AnnuitiesCardProps;
  expenses: ExpensesCardProps;
  goals: GoalsCardProps;
  investments: InvestmentsCardProps;
  ledgers: LedgersCardsProps;
  reconcile: ReconcileCardProps;
}

// Three Ledger cells and the five other cards; Annuities is optional.
const SKELETON_CARDS = 8;

/**
 * Every area's main figures on one page, money first and setup last. While
 * the areas load it holds them all behind one skeleton, then shows them
 * together, as the nav does (#1047, #1102): no card appears after the rest
 * or shows the wrong title meanwhile. A failure never holds the page (that
 * card shows its error), and neither does a slow area past
 * `useDashboardHold`'s wait.
 * The Ledgers' figures take three cells, laid out by `LedgersCards`.
 */
export function DashboardView({
  accounts,
  annuities,
  expenses,
  goals,
  investments,
  ledgers,
  reconcile,
}: DashboardViewProps) {
  const isHeld = useDashboardHold(
    [
      accounts,
      annuities,
      expenses,
      goals,
      investments,
      ledgers,
      reconcile,
    ].some((area) => area.status === "loading"),
  );

  return (
    <PageContainer className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {DASHBOARD_VIEW_COPY.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          {DASHBOARD_VIEW_COPY.tagline}
        </p>
      </div>
      {isHeld ? (
        <div
          role="status"
          aria-label={DASHBOARD_VIEW_COPY.loading}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({ length: SKELETON_CARDS }, (_, i) => (
            <Skeleton
              key={i}
              // The third stands in for Recent Transactions, two rows tall.
              className={cn(
                "h-24 rounded-xl",
                i === 2 &&
                  "sm:col-span-2 lg:col-span-1 lg:row-span-2 lg:h-auto",
              )}
            />
          ))}
        </div>
      ) : (
        // Dense flow on two columns fills the cell beside a lone Ledgers
        // card when Recent Transactions runs full width under it.
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:grid-flow-row-dense lg:grid-cols-3 lg:grid-flow-row">
          <LedgersCards {...ledgers} />
          <GoalsCard {...goals} />
          <ReconcileCard {...reconcile} />
          <InvestmentsCard {...investments} />
          <AccountsCard {...accounts} />
          <ExpensesCard {...expenses} />
          {(annuities.status !== "ready" || annuities.annuities.length > 0) && (
            <AnnuitiesCard {...annuities} />
          )}
        </div>
      )}
    </PageContainer>
  );
}

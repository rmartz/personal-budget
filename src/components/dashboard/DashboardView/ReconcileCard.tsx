"use client";

import { APP_SHELL_COPY } from "@/components/app-shell/copy";
import {
  DashboardCard,
  type DashboardCardStatus,
} from "@/components/dashboard/DashboardCard";
import { DASHBOARD_VIEW_COPY as COPY } from "@/components/dashboard/DashboardView/DashboardView.copy";
import { MISSING_INPUTS_CARD_COPY } from "@/components/investments/copy";
import { RECONCILE_RESULTS_VIEW_COPY } from "@/components/reconcile/ReconcileResultsView.copy";
import type { ClosedMonth } from "@/lib/firebase/schema/closed-months";
import { currencyFormatter } from "@/lib/formatters";
import { formatReconciliationMonth } from "@/lib/reconciliation/reconciliation-month";
import type { ReconciliationOutcome } from "@/lib/reconciliation/reconciliation-types";
import { toCents } from "@/lib/reconciliation/to-cents";

export interface ReconcileCardProps {
  /** There is at least one cash account to enter a balance for. */
  hasCashAccounts: boolean;
  isOutOfDate?: boolean;
  /** Last month as it closed; undefined until it has. */
  lastClosed?: Pick<ClosedMonth, "outcome">;
  /** `YYYY-MM` */
  lastMonth: string;
  /** This month's outcome. */
  outcome: ReconciliationOutcome;
  status: DashboardCardStatus;
}

function currentFigure(
  outcome: ReconciliationOutcome,
  hasCashAccounts: boolean,
): string {
  const { completeness, holdingsNeeded, result } = outcome;
  if (result !== undefined) {
    return result.cashGap > 0
      ? COPY.cashGap(currencyFormatter.format(-result.cashGap))
      : COPY.unallocatedCash(currencyFormatter.format(result.unallocatedCash));
  }
  if (!hasCashAccounts) return MISSING_INPUTS_CARD_COPY.cashAccounts.title;
  if (holdingsNeeded) return MISSING_INPUTS_CARD_COPY.holdings.title;
  return COPY.balancesToEnter(
    completeness.missingAccountIds.length +
      outcome.missingCardIds.length +
      outcome.missingHoldingIds.length,
  );
}

function lastResultLine(
  month: string,
  { outcome: { result } }: Pick<ClosedMonth, "outcome">,
): string {
  const monthName = formatReconciliationMonth(month);
  if (result === undefined) return COPY.closedWithoutResult(monthName);
  // As /reconcile words it, including a trade of nothing.
  const trade = toCents(result.recommendedInvestment);
  return COPY.lastResult(
    monthName,
    trade < 0
      ? RECONCILE_RESULTS_VIEW_COPY.toSell
      : RECONCILE_RESULTS_VIEW_COPY.toInvest,
    currencyFormatter.format(Math.abs(trade)),
  );
}

/** Where this month's reconciliation stands, and how last month closed. */
export function ReconcileCard({
  hasCashAccounts,
  isOutOfDate = false,
  lastClosed,
  lastMonth,
  outcome,
  status,
}: ReconcileCardProps) {
  return (
    <DashboardCard
      detail={lastClosed && lastResultLine(lastMonth, lastClosed)}
      figure={currentFigure(outcome, hasCashAccounts)}
      href="/reconcile"
      isOutOfDate={isOutOfDate}
      status={status}
      title={APP_SHELL_COPY.linkReconcile}
    />
  );
}

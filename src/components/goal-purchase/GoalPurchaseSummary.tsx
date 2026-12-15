"use client";

import { InfoTooltip } from "@/components/info-tooltip";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { SavingsGoalPurchase } from "@/lib/firebase/schema/savings-goals";
import { currencyFormatter } from "@/lib/formatters";
import type { GoalProgress } from "@/lib/goal-progress";

import { GOAL_PURCHASE_SUMMARY_COPY as COPY } from "./copy";

export interface GoalPurchaseSummaryProps {
  /** The ledger's cash, to flag a still-funded amount that exceeds it. */
  ledgerCashBalance: number;
  progress: GoalProgress;
  purchases: SavingsGoalPurchase[];
}

const purchaseDayFormatter = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

/** A `YYYY-MM-DD` day for display; it has no timezone, so format it as UTC. */
function formatPurchaseDay(day: string): string {
  return purchaseDayFormatter.format(new Date(`${day}T00:00:00Z`));
}

/** What has been spent on a goal, what is still funded and what is left. */
export function GoalPurchaseSummary({
  ledgerCashBalance,
  progress,
  purchases,
}: GoalPurchaseSummaryProps) {
  const isFundedBeyondCash = progress.fundedAvailable > ledgerCashBalance;
  const spent = currencyFormatter.format(progress.spentAmount);
  const funded = currencyFormatter.format(progress.fundedAvailable);
  const leftToFund = currencyFormatter.format(progress.leftToFund);

  return (
    <Card>
      <CardContent className="pt-6">
        <dl className="grid grid-cols-3 gap-4">
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">{COPY.spentLabel}</dt>
            <dd className="font-mono text-lg font-semibold tabular-nums">
              {spent}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">
              {COPY.fundedLabel}
            </dt>
            <dd className="font-mono text-lg font-semibold tabular-nums">
              {isFundedBeyondCash ? (
                <InfoTooltip
                  className="text-amber-700 dark:text-amber-400"
                  label={COPY.fundedBeyondCash(
                    currencyFormatter.format(ledgerCashBalance),
                  )}
                >
                  {funded}
                </InfoTooltip>
              ) : (
                funded
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="text-xs text-muted-foreground">
              {COPY.leftToFundLabel}
            </dt>
            <dd className="font-mono text-lg font-semibold tabular-nums">
              {leftToFund}
            </dd>
          </div>
        </dl>
      </CardContent>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold">
          {COPY.purchasesTitle}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {purchases.length === 0 ? (
          <p className="px-4 pb-3 text-sm text-muted-foreground">
            {COPY.emptyPurchases}
          </p>
        ) : (
          <ul>
            {purchases.map((purchase) => (
              <li
                key={purchase.id}
                className="flex items-center justify-between gap-4 border-t px-4 py-2 text-sm"
              >
                <span className="flex min-w-0 items-baseline gap-3">
                  <span className="shrink-0 text-muted-foreground">
                    {purchase.transactionId === undefined
                      ? COPY.unlinkedPurchase(formatPurchaseDay(purchase.date))
                      : formatPurchaseDay(purchase.date)}
                  </span>
                  {purchase.description !== undefined && (
                    <span className="truncate">{purchase.description}</span>
                  )}
                </span>
                <span className="shrink-0 font-mono tabular-nums">
                  {currencyFormatter.format(purchase.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
